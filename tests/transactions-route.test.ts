import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST, PUT } from '@/app/api/v1/transactions/[[...slug]]/route';
import { TransactionService } from '@/lib/services/transaction.service';
import { TransactionCategory, TransactionType } from '@/lib/models/transaction.model';

vi.mock('@/lib/services/transaction.service', () => ({
	TransactionService: { getInstance: vi.fn() },
}));

const create = vi.fn();
const update = vi.fn();
const getList = vi.fn();
const getBalance = vi.fn();
const getCategoryStats = vi.fn();

const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
	throw new Error('Network access is disabled in tests');
});

interface RouteResponse {
	status: number;
	body: Record<string, any>;
}

const validCreate = {
	amount: 50000,
	description: 'Ăn phở',
	type: TransactionType.EXPENSE,
	category: TransactionCategory.AN_UONG,
};

function makeRequest(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }): NextRequest {
	return new NextRequest(url, init);
}

async function parse(res: Response): Promise<RouteResponse> {
	return { status: res.status, body: (await res.json()) as Record<string, any> };
}

beforeEach(() => {
	vi.mocked(TransactionService.getInstance).mockReset();
	create.mockReset();
	update.mockReset();
	getList.mockReset();
	getBalance.mockReset();
	getCategoryStats.mockReset();

	vi.mocked(TransactionService.getInstance).mockReturnValue({
		create,
		update,
		getList,
		getBalance,
		getCategoryStats,
	} as unknown as TransactionService);

	create.mockResolvedValue([null, { _id: '1', ...validCreate }]);
	update.mockResolvedValue([null, { _id: '1', ...validCreate }]);
	getList.mockResolvedValue([
		null,
		{ data: [], total: 0, page: 1, limit: 10, totalPages: 0, hasNext: false, hasPrev: false },
	]);
	getBalance.mockResolvedValue([null, { income: 0, expense: 0 }]);
	getCategoryStats.mockResolvedValue([null, {}]);
});

afterEach(() => {
	expect(fetchSpy).not.toHaveBeenCalled();
});

describe('POST /api/v1/transactions', () => {
	it('returns 400 when body is invalid and does not call service', async () => {
		const invalidBodies: unknown[] = [
			{},
			{ ...validCreate, amount: 0 },
			{ ...validCreate, amount: -10 },
			{ ...validCreate, description: '   ' },
			{ ...validCreate, type: 'bad' },
			{ ...validCreate, category: 'bad' },
		];

		for (const body of invalidBodies) {
			create.mockClear();
			const res = await POST(
				makeRequest('http://localhost/api/v1/transactions', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(body),
				}),
			);
			const parsed = await parse(res);
			expect(parsed.status).toBe(400);
			expect(parsed.body.success).toBe(false);
			expect(create).not.toHaveBeenCalled();
		}
	});

	it('returns 400 for malformed JSON', async () => {
		const res = await POST(
			makeRequest('http://localhost/api/v1/transactions', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: '{"amount":',
			}),
		);
		expect(res.status).toBe(400);
		expect(create).not.toHaveBeenCalled();
	});

	it('returns 201 and passes whitelisted data with system_user on valid body (RF1)', async () => {
		const res = await POST(
			makeRequest('http://localhost/api/v1/transactions', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...validCreate, _id: 'hacked', userId: 'attacker' }),
			}),
		);
		const parsed = await parse(res);
		expect(parsed.status).toBe(201);
		expect(create).toHaveBeenCalledTimes(1);
		expect(create).toHaveBeenCalledWith({ ...validCreate, userId: 'system_user' });
	});
});

describe('PUT /api/v1/transactions', () => {
	it('returns 400 when id is missing', async () => {
		const res = await PUT(
			makeRequest('http://localhost/api/v1/transactions', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ amount: 1000 }),
			}),
		);
		expect(res.status).toBe(400);
		expect(update).not.toHaveBeenCalled();
	});

	it('returns 400 when body is invalid', async () => {
		for (const body of [{}, { amount: -5 }, { description: '' }, { type: 'bad' }]) {
			update.mockClear();
			const res = await PUT(
				makeRequest('http://localhost/api/v1/transactions?id=1', {
					method: 'PUT',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(body),
				}),
			);
			expect(res.status).toBe(400);
			expect(update).not.toHaveBeenCalled();
		}
	});

	it('returns 200 and passes whitelisted partial data on valid body', async () => {
		const res = await PUT(
			makeRequest('http://localhost/api/v1/transactions?id=1', {
				method: 'PUT',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ amount: 120000, userId: 'attacker', _id: 'hacked' }),
			}),
		);
		const parsed = await parse(res);
		expect(parsed.status).toBe(200);
		expect(update).toHaveBeenCalledWith('1', { amount: 120000 });
	});
});

describe('GET /api/v1/transactions', () => {
	const params = Promise.resolve({ slug: undefined });

	it('passes filter, sort, page and limit to getList', async () => {
		const res = await GET(
			makeRequest(
				'http://localhost/api/v1/transactions?timeRange=today&type=expense&category=%C4%82n%20u%E1%BB%91ng&search=a.b&sort=amount_desc&page=2&limit=20',
			),
			{ params },
		);
		expect(res.status).toBe(200);
		expect(getList).toHaveBeenCalledTimes(1);

		const [filter, page, limit, sort] = getList.mock.calls[0];
		expect(filter.userId).toBe('system_user');
		expect(filter.type).toBe('expense');
		expect(filter.category).toBe('Ăn uống');
		expect(filter.description).toEqual({ $regex: 'a\\.b', $options: 'i' });
		expect(filter.createdAt).toBeInstanceOf(Object);
		expect(page).toBe(2);
		expect(limit).toBe(20);
		expect(sort).toEqual({ amount: -1, createdAt: -1 });
	});

	it('passes the built filter to getBalance for /balances', async () => {
		const res = await GET(
			makeRequest('http://localhost/api/v1/transactions/balances?timeRange=month&type=income'),
			{ params: Promise.resolve({ slug: ['balances'] }) },
		);
		expect(res.status).toBe(200);
		const [filter] = getBalance.mock.calls[0];
		expect(filter.userId).toBe('system_user');
		expect(filter.type).toBe('income');
		expect(filter.createdAt).toBeDefined();
	});

	it('passes the built filter to getCategoryStats for /categories', async () => {
		const res = await GET(
			makeRequest('http://localhost/api/v1/transactions/categories?timeRange=custom&from=2026-01-01&to=2026-01-31&category=%C4%82n%20u%E1%BB%91ng'),
			{ params: Promise.resolve({ slug: ['categories'] }) },
		);
		expect(res.status).toBe(200);
		const [filter] = getCategoryStats.mock.calls[0];
		expect(filter.userId).toBe('system_user');
		expect(filter.category).toBe('Ăn uống');
		expect(filter.createdAt).toBeDefined();
	});
});
