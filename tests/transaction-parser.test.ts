import { describe, expect, it } from 'vitest';
import {
	parseTransactionMessage,
	type TransactionParseFailure,
	type TransactionParseResult,
} from '@/lib/utils/transaction-parser';
import {
	AMOUNT_MAX,
	AMOUNT_MIN,
	DESCRIPTION_MAX_LENGTH,
} from '@/lib/const/decision';

const NOW = new Date(2026, 11, 21, 12, 0, 0);

function parse(
	input: string,
	now: Date = NOW,
): TransactionParseResult {
	return parseTransactionMessage(input, { now });
}

function expectOk(
	input: string,
	amount: number,
	description: string,
	now: Date = NOW,
): void {
	expect(parse(input, now)).toEqual({ ok: true, amount, description });
}

function expectFailure(
	input: string,
	reason: TransactionParseFailure,
	now: Date = NOW,
): void {
	expect(parse(input, now)).toEqual({ ok: false, reason });
}

describe('transaction parser: input and basic examples (P-01..P-09)', () => {
	it('rejects empty and whitespace-only input as empty_input', () => {
		expectFailure('', 'empty_input');
		expectFailure('   ', 'empty_input');
		expectFailure('\t\n\r ', 'empty_input');
	});

	it('parses the QA P-01..P-09 examples with exact descriptions', () => {
		expectOk('Ăn phở 50k', 50000, 'Ăn phở');
		expectOk('nhận lương 15 triệu', 15000000, 'nhận lương');
		expectOk('cà phê 25.000đ', 25000, 'cà phê');
		expectOk('mua sắm 1,5tr', 1500000, 'mua sắm');
		expectOk('trả nợ 500 nghìn', 500000, 'trả nợ');
		expectOk('đổ xăng 30.000', 30000, 'đổ xăng');
		expectOk(
			'chuyển tiền cho vợ 2tr',
			2000000,
			'chuyển tiền cho vợ',
		);
		expectOk('mua 2 cái áo 300k', 300000, 'mua 2 cái áo');
		expectOk('mua 2 ly cà phê 50k', 50000, 'mua 2 ly cà phê');
	});

	it('ignores bare quantities below 1000 and accepts 1000 as a bare amount', () => {
		expectOk('mua 2 cái áo 300k', 300000, 'mua 2 cái áo');
		expectOk('mua 1000', 1000, 'mua');
		expectOk('mua 2000', 2000, 'mua');
		expectFailure('mua 999', 'missing_amount');
	});
});

describe('transaction parser: amount separators, units, grouping (P-10..P-12)', () => {
	it('rejects multiple explicit amounts as ambiguous_amount', () => {
		expectFailure('mua 2 thứ 20k và 30k', 'ambiguous_amount');
		expectFailure('50k 20k', 'ambiguous_amount');
	});

	it('rejects multiple bare amounts >= 1000 as ambiguous_amount', () => {
		expectFailure('mua 2000 và 3000', 'ambiguous_amount');
	});

	it('parses decimal/grouped forms from P-11', () => {
		expectOk('mua 1.5 triệu', 1500000, 'mua');
		expectOk('mua 2,5 triệu', 2500000, 'mua');
		expectOk('mua 0,5k', 500, 'mua');
		expectOk('mua 1.234.567đ', 1234567, 'mua');
		expectOk('mua 50,000đ', 50000, 'mua');
		expectOk('mua 2,5tr', 2500000, 'mua');
	});

	it('parses dot-thousand vs dot-decimal forms from P-12', () => {
		expectOk('mua 1.500đ', 1500, 'mua');
		expectOk('mua 1.5tr', 1500000, 'mua');
		expectOk('mua 1,5tr', 1500000, 'mua');
		expectOk('mua 1.500đ', 1500, 'mua');
	});

	it('supports all documented units', () => {
		expectOk('mua 2k', 2000, 'mua');
		expectOk('mua 2 nghìn', 2000, 'mua');
		expectOk('mua 2 ngàn', 2000, 'mua');
		expectOk('mua 2tr', 2000000, 'mua');
		expectOk('mua 2 triệu', 2000000, 'mua');
		expectOk('mua 2 tỷ', 2000000000, 'mua');
		expectOk('mua 2ty', 2000000000, 'mua');
		expectOk('mua 2ti', 2000000000, 'mua');
		expectOk('mua 50 đồng', 50, 'mua');
		expectOk('mua 50 dong', 50, 'mua');
		expectOk('mua 50 vnd', 50, 'mua');
		expectOk('mua 50 d', 50, 'mua');
	});

	it('rejects two-group thousand ambiguity when multiplier > 1', () => {
		expectFailure('mua 1,500 triệu', 'ambiguous_amount');
		expectFailure('mua 2.500k', 'ambiguous_amount');
		expectFailure('mua 0,500 triệu', 'ambiguous_amount');
		expectOk('mua 1.500đ', 1500, 'mua');
	});

	it('rejects malformed explicit grouping and ignores malformed bare grouping', () => {
		expectFailure('mua 1.2345k', 'invalid_amount');
		expectFailure('mua 1.23.456đ', 'invalid_amount');
		expectFailure('mua 1.2345', 'missing_amount');
	});
});

describe('transaction parser: invalid, missing, bounds (P-13..P-16)', () => {
	it('rejects fractional VND amounts (P-13)', () => {
		expectFailure('1,5đ', 'invalid_amount');
		expectFailure('0,5đ', 'invalid_amount');
		expectFailure('mua 1,5đ', 'invalid_amount');
		expectFailure('mua 0,5đ', 'invalid_amount');
	});

	it('rejects negative and zero amounts (P-14)', () => {
		expectFailure('-50k', 'invalid_amount');
		expectFailure('âm 50k', 'invalid_amount');
		expectFailure('âm 50k'.normalize('NFD'), 'invalid_amount');
		expectFailure('0đ', 'invalid_amount');
		expectFailure('0k', 'invalid_amount');
		expectFailure('0 đồng', 'invalid_amount');
		expectFailure('mua -50k', 'invalid_amount');
	});

	it('distinguishes missing amount from missing description (P-15)', () => {
		expectFailure('ăn phở', 'missing_amount');
		expectFailure('nhận lương', 'missing_amount');
		expectFailure('50k', 'missing_description');
		expectFailure('50.000', 'missing_description');
		expectFailure('1đ', 'missing_description');
	});

	it('accepts exactly AMOUNT_MIN and AMOUNT_MAX and rejects out-of-range', () => {
		expect(AMOUNT_MIN).toBe(1);
		expect(AMOUNT_MAX).toBe(1_000_000_000_000);
		expectOk('mua 1đ', 1, 'mua');
		expectOk('mua 1.000.000.000.000đ', AMOUNT_MAX, 'mua');
		expectFailure('mua 1.000.000.000.001đ', 'invalid_amount');
		expectFailure('1.000.000.000.001đ', 'invalid_amount');
		expectOk('mua 1.000.000.000.000', AMOUNT_MAX, 'mua');
		expectFailure('mua 1.000.000.000.001', 'invalid_amount');
	});

	it('rejects huge overflow and Infinity-like inputs without throwing', () => {
		expectFailure('mua 999999999999999999999đ', 'invalid_amount');
		expectFailure('999999999999999999999đ', 'invalid_amount');
		expectFailure('mua 999999999999999999999999999999999999', 'invalid_amount');
		expectFailure('mua Infinity', 'missing_amount');
		expectFailure('Infinity', 'missing_amount');
		expect(() => parse('mua 999999999999999999999999999999đ')).not.toThrow();
	});
});

describe('transaction parser: signs and separators', () => {
	it('does not treat a hyphen between digits as a sign', () => {
		expectOk(
			'mua 2-3 ly cà phê 50k',
			50000,
			'mua 2-3 ly cà phê',
		);
		expectFailure('mua 2-3', 'missing_amount');
	});

	it('treats spaced hyphen as punctuation', () => {
		expectOk('ăn phở - 50k', 50000, 'ăn phở');
		expectOk('mua - 50k', 50000, 'mua');
	});

	it('treats adjacent minus and leading am word as negative', () => {
		expectFailure('ăn phở -50k', 'invalid_amount');
		expectFailure('mua -50k', 'invalid_amount');
		expectFailure('mua âm 50k', 'invalid_amount');
		expectFailure('mua am 50k', 'invalid_amount');
	});
});

describe('transaction parser: case and diacritics normalization (P-17)', () => {
	it('normalizes matching but preserves original description text', () => {
		expectOk('ĂN PHỞ 50K', 50000, 'ĂN PHỞ');
		expectOk('an pho 50k', 50000, 'an pho');
		expectOk('AN PHO 50K', 50000, 'AN PHO');
		expectOk('Cà phê 25.000Đ', 25000, 'Cà phê');
		expectOk('ca phe 25.000d', 25000, 'ca phe');
		expectOk('NHẬN LƯƠNG 15 TRIỆU', 15000000, 'NHẬN LƯƠNG');
		expectOk('nhan luong 15 trieu', 15000000, 'nhan luong');
	});

	it('handles NFD-decomposed input including unit diacritics', () => {
		expectOk('mua 2 tỷ'.normalize('NFD'), 2000000000, 'mua');
		expectFailure('2 tỷ'.normalize('NFD'), 'missing_description');
		const decomposedDesc = 'ăn phở'.normalize('NFD');
		expectOk(
			`${decomposedDesc} 50k`,
			50000,
			decomposedDesc,
		);
	});
});

describe('transaction parser: dates and relative phrases (P-18/P-19)', () => {
	it('rejects non-today relative phrases at fixed clock 2026-12-21', () => {
		expectFailure('hôm qua ăn phở 50k', 'unsupported_date');
		expectFailure('ngày 5/12 mua sắm 1tr', 'unsupported_date');
		expectFailure('2 ngày trước đổ xăng 30k', 'unsupported_date');
		expectFailure('tuần trước trả nợ 500k', 'unsupported_date');
		expectFailure('mai mua sắm 1tr', 'unsupported_date');
	});

	it('rejects all other relative non-today expressions', () => {
		expectFailure('hôm kia ăn phở 50k', 'unsupported_date');
		expectFailure('ngày mốt ăn phở 50k', 'unsupported_date');
		expectFailure('tháng trước ăn phở 50k', 'unsupported_date');
		expectFailure('tháng sau ăn phở 50k', 'unsupported_date');
		expectFailure('năm ngoái ăn phở 50k', 'unsupported_date');
		expectFailure('năm sau ăn phở 50k', 'unsupported_date');
		expectFailure('trước đây ăn phở 50k', 'unsupported_date');
		expectFailure('1 tuần sau ăn phở 50k', 'unsupported_date');
		expectFailure('3 tháng trước ăn phở 50k', 'unsupported_date');
		expectFailure('2 năm trước đây ăn phở 50k', 'unsupported_date');
	});

	it('allows today words and times and strips them from descriptions', () => {
		expectOk('hôm nay ăn phở 50k', 50000, 'ăn phở');
		expectOk('sáng nay cà phê 25k', 25000, 'cà phê');
		expectOk('lúc 10h ăn phở 50k', 50000, 'ăn phở');
		expectOk('ăn phở 50k', 50000, 'ăn phở');
		expectOk('trưa nay cơm 30k', 30000, 'cơm');
		expectOk('chiều nay cà phê 25k', 25000, 'cà phê');
		expectOk('tối nay ăn phở 50k', 50000, 'ăn phở');
		expectOk('đêm nay ăn phở 50k', 50000, 'ăn phở');
	});

	it('never parses times as amounts', () => {
		expectOk('lúc 10h ăn phở 50k', 50000, 'ăn phở');
		expectOk('lúc 10:30 ăn phở 50k', 50000, 'ăn phở');
		expectOk('ăn phở 50k 10h30', 50000, 'ăn phở');
		expectOk('ăn phở 50k 10 giờ 30', 50000, 'ăn phở');
		expectOk('lúc 10 h ăn phở 50k', 50000, 'ăn phở');
		expectOk('mua 10h 50k', 50000, 'mua');
		expectOk('mua 10:30 50k', 50000, 'mua');
		expectFailure('10h', 'missing_amount');
		expectFailure('10:30', 'missing_amount');
	});

	it('accepts today calendar dates in all numeric formats and strips ngay', () => {
		expectOk('ăn phở 50k ngày 21/12/2026', 50000, 'ăn phở');
		expectOk('ăn phở 50k 21-12-2026', 50000, 'ăn phở');
		expectOk('ăn phở 50k 2026/12/21', 50000, 'ăn phở');
		expectOk('ăn phở 50k 21/12', 50000, 'ăn phở');
		expectOk('ăn phở 50k 21/12/26', 50000, 'ăn phở');
		expectOk('ăn phở 50k ngày 21-12-2026', 50000, 'ăn phở');
	});

	it('rejects non-today or invalid calendar dates', () => {
		expectFailure('ăn phở 50k ngày 22/12/2026', 'unsupported_date');
		expectFailure('ăn phở 50k 22/12', 'unsupported_date');
		expectFailure('ăn phở 50k 21/12/1999', 'unsupported_date');
		expectFailure('ăn phở 50k 2026/12/22', 'unsupported_date');
		expectFailure('ăn phở 50k 31/02/2026', 'unsupported_date');
		expectFailure('ăn phở 50k 21/13/2026', 'unsupported_date');
		expectFailure('ăn phở 50k 32/12/2026', 'unsupported_date');
		expectFailure('ăn phở 50k 12/2026', 'unsupported_date');
		expectFailure('ăn phở 50k 2026-12-21', 'unsupported_date');
	});

	it('handles prose date expressions', () => {
		expectOk(
			'ăn phở 50k ngày 21 tháng 12 năm 2026',
			50000,
			'ăn phở',
		);
		expectOk('ăn phở 50k ngày 21 tháng 12', 50000, 'ăn phở');
		expectOk(
			'ăn phở 50k ngày 21 tháng 12 năm 26',
			50000,
			'ăn phở',
		);
		expectFailure(
			'ăn phở 50k ngày 20 tháng 12 năm 2026',
			'unsupported_date',
		);
		expectOk(
			'ăn phở 50k tháng 12 năm 2026',
			50000,
			'ăn phở',
		);
		expectFailure(
			'ăn phở 50k tháng 11 năm 2026',
			'unsupported_date',
		);
		expectFailure(
			'ăn phở 50k tháng 12 năm 2025',
			'unsupported_date',
		);
		expectOk('ăn phở 50k năm 2026', 50000, 'ăn phở');
		expectFailure('ăn phở 50k năm 2025', 'unsupported_date');
	});

	it('does not treat bare thang 8 as a date', () => {
		expectOk(
			'lương tháng 8 15.000.000',
			15000000,
			'lương tháng 8',
		);
	});

	it('uses the provided now date for calendar comparisons', () => {
		const otherDay = new Date(2026, 11, 22, 12, 0, 0);
		expectOk(
			'ăn phở 50k ngày 22/12/2026',
			50000,
			'ăn phở',
			otherDay,
		);
		expectFailure(
			'ăn phở 50k ngày 21/12/2026',
			'unsupported_date',
			otherDay,
		);
	});
});

describe('transaction parser: phone masking and date-like tokens', () => {
	it('masks phones from amounts but keeps them in descriptions', () => {
		expectOk(
			'gọi 0912345678 mua 50k',
			50000,
			'gọi 0912345678 mua',
		);
		expectOk(
			'gọi 02431234567 mua 50k',
			50000,
			'gọi 02431234567 mua',
		);
		expectOk(
			'gọi +84912345678 mua 50k',
			50000,
			'gọi +84912345678 mua',
		);
		expectOk(
			'gọi +84 912345678 mua 50k',
			50000,
			'gọi +84 912345678 mua',
		);
		expectFailure('gọi 0912345678', 'missing_amount');
	});

	it('treats date-like slash tokens as dates, never amounts', () => {
		expectFailure('mua 12/2026 50k', 'unsupported_date');
		expectFailure('mua 22/12/2026 50k', 'unsupported_date');
		expectOk('mua 50k 21/12/2026', 50000, 'mua');
	});
});

describe('transaction parser: description normalization (P-20)', () => {
	it('trims spaces and leading/trailing punctuation', () => {
		expectOk('  ,; ăn phở 50k ! ', 50000, 'ăn phở');
		expectOk('(mua sắm) 50k!', 50000, 'mua sắm');
		expectOk('ăn phở / 50k', 50000, 'ăn phở');
		expectOk('ăn phở - 50k', 50000, 'ăn phở');
	});

	it('collapses tabs, newlines, and strips control chars', () => {
		expectOk('ăn\tphở\n50k\u0000\u0007', 50000, 'ăn phở');
		expectOk('ăn phở\u0007 50k', 50000, 'ăn phở');
		expectOk('mua\r\n  sắm\t50k', 50000, 'mua sắm');
	});

	it('keeps emoji and HTML deterministically', () => {
		const input = '🎉 mua <b>đồ</b> 50k';
		const first = parse(input);
		const second = parse(input);
		expect(first).toEqual({
			ok: true,
			amount: 50000,
			description: '🎉 mua <b>đồ</b>',
		});
		expect(second).toEqual(first);
	});

	it('keeps exactly DESCRIPTION_MAX_LENGTH and truncates longer descriptions', () => {
		expect(DESCRIPTION_MAX_LENGTH).toBe(200);
		const d200 = 'a'.repeat(200);
		const d201 = 'a'.repeat(201);
		const d500 = 'a'.repeat(500);
		expectOk(`${d200} 50k`, 50000, d200);
		expectOk(`${d201} 50k`, 50000, d200);
		expectOk(`${d500} 50k`, 50000, d200);
	});

	it('truncates by Unicode code points, not UTF-16 units', () => {
		const emojis = '😀'.repeat(200);
		expectOk(`${emojis} 50k`, 50000, emojis);
		const longer = '😀'.repeat(201);
		expectOk(`${longer} 50k`, 50000, '😀'.repeat(200));
	});

	it('requires a non-empty description after removing amount and date tokens', () => {
		expectFailure('50k', 'missing_description');
		expectFailure('hôm nay 50k', 'missing_description');
		expectFailure('- 50k -', 'missing_description');
		expectFailure('  50k  ', 'missing_description');
	});

	it('is deterministic for repeated calls', () => {
		const input = 'Ăn phở 50k';
		expect(parse(input)).toEqual(parse(input));
	});
});
