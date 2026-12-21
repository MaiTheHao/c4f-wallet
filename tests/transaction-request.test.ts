import { describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import {
	buildTransactionQuery,
	escapeRegex,
	parseCreateTransactionBody,
	parseUpdateTransactionBody,
} from '@/lib/context/transaction-request';
import { TransactionCategory, TransactionType } from '@/lib/models/transaction.model';
import { AMOUNT_MAX, DESCRIPTION_MAX_LENGTH } from '@/lib/const/decision';

const validCreate = {
	amount: 50000,
	description: 'Ăn phở',
	type: TransactionType.EXPENSE,
	category: TransactionCategory.AN_UONG,
};

describe('parseCreateTransactionBody', () => {
	it('accepts a valid create payload', () => {
		const result = parseCreateTransactionBody(validCreate);
		expect(result).toEqual({ ok: true, data: validCreate });
	});

	it('defaults category to KHAC when omitted and trims description', () => {
		const result = parseCreateTransactionBody({
			amount: 1000,
			description: '  Cà phê  ',
			type: TransactionType.EXPENSE,
		});
		expect(result).toEqual({
			ok: true,
			data: {
				amount: 1000,
				description: 'Cà phê',
				type: TransactionType.EXPENSE,
				category: TransactionCategory.KHAC,
			},
		});
	});

	it('rejects negative, zero, non-integer and above-max amounts (RF1)', () => {
		for (const amount of [-1, 0, 1.5, AMOUNT_MAX + 1]) {
			const result = parseCreateTransactionBody({ ...validCreate, amount });
			expect(result.ok).toBe(false);
		}
	});

	it('rejects empty, whitespace and too-long descriptions', () => {
		for (const description of ['', '   ', 'a'.repeat(DESCRIPTION_MAX_LENGTH + 1)]) {
			const result = parseCreateTransactionBody({ ...validCreate, description });
			expect(result.ok).toBe(false);
		}
	});

	it('rejects unknown type and category', () => {
		expect(parseCreateTransactionBody({ ...validCreate, type: 'transfer' }).ok).toBe(false);
		expect(parseCreateTransactionBody({ ...validCreate, category: 'Không tồn tại' }).ok).toBe(false);
	});

	it('strips mass-assignment fields such as _id, userId, createdAt (RF1)', () => {
		const result = parseCreateTransactionBody({
			...validCreate,
			_id: 'hacked',
			userId: 'attacker',
			createdAt: '2020-01-01',
		});
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.data).toEqual(validCreate);
			expect(result.data).not.toHaveProperty('_id');
			expect(result.data).not.toHaveProperty('userId');
			expect(result.data).not.toHaveProperty('createdAt');
		}
	});

	it('returns a Vietnamese error message on invalid input', () => {
		const result = parseCreateTransactionBody({ ...validCreate, amount: 0 });
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error.length).toBeGreaterThan(0);
			expect(result.error).toMatch(/[à-ỹ]/i);
		}
	});

	it('rejects non-object bodies', () => {
		for (const body of [null, undefined, [], 'hello', 42]) {
			expect(parseCreateTransactionBody(body).ok).toBe(false);
		}
	});
});

describe('parseUpdateTransactionBody', () => {
	it('accepts a valid partial update', () => {
		const result = parseUpdateTransactionBody({ amount: 120000 });
		expect(result).toEqual({ ok: true, data: { amount: 120000 } });
	});

	it('rejects an empty update payload', () => {
		expect(parseUpdateTransactionBody({}).ok).toBe(false);
		expect(parseUpdateTransactionBody({ userId: 'attacker' }).ok).toBe(false);
	});

	it('rejects invalid field values', () => {
		expect(parseUpdateTransactionBody({ amount: 0 }).ok).toBe(false);
		expect(parseUpdateTransactionBody({ description: '' }).ok).toBe(false);
		expect(parseUpdateTransactionBody({ type: 'bad' }).ok).toBe(false);
		expect(parseUpdateTransactionBody({ category: 'bad' }).ok).toBe(false);
	});

	it('strips extra fields from updates (RF1)', () => {
		const result = parseUpdateTransactionBody({
			description: 'Mới',
			_id: 'hacked',
			userId: 'attacker',
		});
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.data).toEqual({ description: 'Mới' });
			expect(result.data).not.toHaveProperty('_id');
			expect(result.data).not.toHaveProperty('userId');
		}
	});
});

describe('escapeRegex', () => {
	it('escapes all regex metacharacters so they match literally', () => {
		const payload = '.*+?^${}()|[]\\';
		const escaped = escapeRegex(payload);
		const regex = new RegExp(escaped);
		expect(regex.test(payload)).toBe(true);
		expect(regex.test('anything else')).toBe(false);
		expect(new RegExp(escapeRegex('a.b')).test('axb')).toBe(false);
		expect(new RegExp(escapeRegex('a.b')).test('a.b')).toBe(true);
	});
});

describe('buildTransactionQuery', () => {
	it('returns defaults with userId, newest sort, page 1 and limit 10', () => {
		const query = buildTransactionQuery(new URLSearchParams());
		expect(query.filter).toEqual({ userId: 'system_user' });
		expect(query.sort).toEqual({ createdAt: -1 });
		expect(query.page).toBe(1);
		expect(query.limit).toBe(10);
	});

	it('maps today, week and month time ranges', () => {
		const today = buildTransactionQuery(new URLSearchParams('timeRange=today'));
		const todayRange = today.filter.createdAt as { $gte: Date; $lte: Date };
		expect(todayRange.$gte.getTime()).toBe(dayjs().startOf('day').valueOf());
		expect(todayRange.$lte.getTime()).toBe(dayjs().endOf('day').valueOf());

		const week = buildTransactionQuery(new URLSearchParams('timeRange=week'));
		const weekRange = week.filter.createdAt as { $gte: Date; $lte: Date };
		expect(weekRange.$gte.getTime()).toBe(dayjs().startOf('isoWeek').valueOf());
		expect(weekRange.$lte.getTime()).toBe(dayjs().endOf('isoWeek').valueOf());

		const month = buildTransactionQuery(new URLSearchParams('timeRange=month'));
		const monthRange = month.filter.createdAt as { $gte: Date; $lte: Date };
		expect(monthRange.$gte.getTime()).toBe(dayjs().startOf('month').valueOf());
		expect(monthRange.$lte.getTime()).toBe(dayjs().endOf('month').valueOf());
	});

	it('parses custom from/to dates with start/end of day and ignores invalid dates', () => {
		const custom = buildTransactionQuery(new URLSearchParams('timeRange=custom&from=2026-01-10&to=2026-01-20'));
		const range = custom.filter.createdAt as { $gte: Date; $lte: Date };
		expect(range.$gte.getTime()).toBe(dayjs('2026-01-10').startOf('day').valueOf());
		expect(range.$lte.getTime()).toBe(dayjs('2026-01-20').endOf('day').valueOf());

		const invalid = buildTransactionQuery(new URLSearchParams('timeRange=custom&from=not-a-date&to=2026-13-99'));
		expect(invalid.filter.createdAt).toBeUndefined();
	});

	it('applies valid type and category filters only', () => {
		const query = buildTransactionQuery(new URLSearchParams('type=income&category=Tiền lương'));
		expect(query.filter.type).toBe('income');
		expect(query.filter.category).toBe('Tiền lương');

		const invalid = buildTransactionQuery(new URLSearchParams('type=bad&category=bad'));
		expect(invalid.filter.type).toBeUndefined();
		expect(invalid.filter.category).toBeUndefined();
	});

	it('trims and limits search to 100 chars and escapes regex metacharacters', () => {
		const query = buildTransactionQuery(new URLSearchParams(`search=${encodeURIComponent('  a.b*  ')}`));
		expect(query.filter.description).toEqual({ $regex: 'a\\.b\\*', $options: 'i' });

		const long = buildTransactionQuery(new URLSearchParams(`search=${'x'.repeat(150)}`));
		expect((long.filter.description as { $regex: string }).$regex).toHaveLength(100);
	});

	it('maps sort options', () => {
		expect(buildTransactionQuery(new URLSearchParams('sort=oldest')).sort).toEqual({ createdAt: 1 });
		expect(buildTransactionQuery(new URLSearchParams('sort=amount_desc')).sort).toEqual({ amount: -1, createdAt: -1 });
		expect(buildTransactionQuery(new URLSearchParams('sort=amount_asc')).sort).toEqual({ amount: 1, createdAt: -1 });
		expect(buildTransactionQuery(new URLSearchParams('sort=newest')).sort).toEqual({ createdAt: -1 });
	});

	it('clamps page and limit', () => {
		const low = buildTransactionQuery(new URLSearchParams('page=-5&limit=0'));
		expect(low.page).toBe(1);
		expect(low.limit).toBe(1);

		const high = buildTransactionQuery(new URLSearchParams('page=3&limit=999'));
		expect(high.page).toBe(3);
		expect(high.limit).toBe(100);

		const nan = buildTransactionQuery(new URLSearchParams('page=abc&limit=xyz'));
		expect(nan.page).toBe(1);
		expect(nan.limit).toBe(10);
	});
});
