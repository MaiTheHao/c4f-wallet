import { Page, Route } from '@playwright/test';

export interface MockTransaction {
	_id: string;
	amount: number;
	description: string;
	type: 'income' | 'expense';
	category: string;
	createdAt: string;
}

export interface MockApiController {
	requests: { method: string; url: string }[];
	getTransactions: () => MockTransaction[];
}

function startOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
}

function endOfDay(date: Date): Date {
	const d = new Date(date);
	d.setHours(23, 59, 59, 999);
	return d;
}

function startOfIsoWeek(date: Date): Date {
	const d = startOfDay(date);
	const day = d.getDay();
	const diff = day === 0 ? -6 : 1 - day;
	d.setDate(d.getDate() + diff);
	return d;
}

function endOfIsoWeek(date: Date): Date {
	const start = startOfIsoWeek(date);
	const end = new Date(start);
	end.setDate(end.getDate() + 6);
	return endOfDay(end);
}

function startOfMonth(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}

function endOfMonth(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function daysAgo(date: Date, days: number): Date {
	const d = new Date(date);
	d.setDate(d.getDate() - days);
	return d;
}

export function createDefaultTransactions(): MockTransaction[] {
	const now = new Date();
	return [
		{
			_id: 'tx-1',
			amount: 50000,
			description: 'Ăn sáng phở',
			type: 'expense',
			category: 'Ăn uống',
			createdAt: now.toISOString(),
		},
		{
			_id: 'tx-2',
			amount: 45000,
			description: 'Cà phê sáng',
			type: 'expense',
			category: 'Ăn uống',
			createdAt: now.toISOString(),
		},
		{
			_id: 'tx-3',
			amount: 100000,
			description: 'Đổ xăng',
			type: 'expense',
			category: 'Xăng xe',
			createdAt: now.toISOString(),
		},
		{
			_id: 'tx-4',
			amount: 15000000,
			description: 'Lương tháng',
			type: 'income',
			category: 'Tiền lương',
			createdAt: now.toISOString(),
		},
		{
			_id: 'tx-5',
			amount: 200000,
			description: 'Mua áo',
			type: 'expense',
			category: 'Mua sắm',
			createdAt: startOfIsoWeek(now).toISOString(),
		},
		{
			_id: 'tx-6',
			amount: 2000000,
			description: 'Tiền nhà',
			type: 'expense',
			category: 'Tiền nhà',
			createdAt: startOfMonth(now).toISOString(),
		},
		{
			_id: 'tx-7',
			amount: 300000,
			description: 'Giao dịch cũ',
			type: 'expense',
			category: 'Khác',
			createdAt: daysAgo(now, 60).toISOString(),
		},
	];
}

function parseDateOnly(value: string | null): Date | null {
	if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
	const parsed = new Date(`${value}T00:00:00`);
	if (Number.isNaN(parsed.getTime())) return null;
	return parsed;
}

function applyFilters(store: MockTransaction[], params: URLSearchParams): MockTransaction[] {
	let result = store.slice();
	const now = new Date();
	const timeRange = params.get('timeRange');

	if (timeRange === 'today') {
		const start = startOfDay(now).getTime();
		const end = endOfDay(now).getTime();
		result = result.filter((tx) => {
			const time = new Date(tx.createdAt).getTime();
			return time >= start && time <= end;
		});
	} else if (timeRange === 'week') {
		const start = startOfIsoWeek(now).getTime();
		const end = endOfIsoWeek(now).getTime();
		result = result.filter((tx) => {
			const time = new Date(tx.createdAt).getTime();
			return time >= start && time <= end;
		});
	} else if (timeRange === 'month') {
		const start = startOfMonth(now).getTime();
		const end = endOfMonth(now).getTime();
		result = result.filter((tx) => {
			const time = new Date(tx.createdAt).getTime();
			return time >= start && time <= end;
		});
	} else if (timeRange === 'custom') {
		const from = parseDateOnly(params.get('from'));
		const to = parseDateOnly(params.get('to'));
		if (from) {
			const start = startOfDay(from).getTime();
			result = result.filter((tx) => new Date(tx.createdAt).getTime() >= start);
		}
		if (to) {
			const end = endOfDay(to).getTime();
			result = result.filter((tx) => new Date(tx.createdAt).getTime() <= end);
		}
	}

	const type = params.get('type');
	if (type === 'income' || type === 'expense') {
		result = result.filter((tx) => tx.type === type);
	}

	const category = params.get('category');
	if (category) {
		result = result.filter((tx) => tx.category === category);
	}

	const search = params.get('search');
	if (search && search.trim() !== '') {
		const term = search.trim().slice(0, 100).toLowerCase();
		result = result.filter((tx) => tx.description.toLowerCase().includes(term));
	}

	return result;
}

function sortTransactions(items: MockTransaction[], sortKey: string | null): MockTransaction[] {
	const sorted = items.slice();
	const time = (tx: MockTransaction) => new Date(tx.createdAt).getTime();

	if (sortKey === 'oldest') {
		sorted.sort((a, b) => time(a) - time(b));
	} else if (sortKey === 'amount_desc') {
		sorted.sort((a, b) => b.amount - a.amount || time(b) - time(a));
	} else if (sortKey === 'amount_asc') {
		sorted.sort((a, b) => a.amount - b.amount || time(b) - time(a));
	} else {
		sorted.sort((a, b) => time(b) - time(a));
	}

	return sorted;
}

function parseChatAmount(message: string): number {
	const match = message.match(/(\d+(?:[.,]\d+)?)\s*(tr|triệu|k|nghìn)?/i);
	if (!match) return 50000;
	const raw = Number(match[1].replace(',', '.'));
	if (!Number.isFinite(raw)) return 50000;
	const unit = (match[2] || '').toLowerCase();
	if (unit === 'tr' || unit === 'triệu') return Math.round(raw * 1_000_000);
	if (unit === 'k' || unit === 'nghìn') return Math.round(raw * 1_000);
	return Math.round(raw);
}

function categorizeChat(message: string): { type: 'income' | 'expense'; category: string } {
	if (/lương|thưởng|lãi/i.test(message)) return { type: 'income', category: 'Tiền lương' };
	if (/xăng/i.test(message)) return { type: 'expense', category: 'Xăng xe' };
	if (/áo|mua sắm/i.test(message)) return { type: 'expense', category: 'Mua sắm' };
	if (/nhà/i.test(message)) return { type: 'expense', category: 'Tiền nhà' };
	if (/ăn|cà phê|phở|sáng|tối|trưa|uống/i.test(message)) {
		return { type: 'expense', category: 'Ăn uống' };
	}
	return { type: 'expense', category: 'Khác' };
}

export async function setupMockWalletApi(
	page: Page,
	initialTransactions?: MockTransaction[],
): Promise<MockApiController> {
	let store: MockTransaction[] = (initialTransactions ?? createDefaultTransactions()).map((tx) => ({
		...tx,
	}));
	let idCounter = store.length + 10;
	const requests: { method: string; url: string }[] = [];

	const fulfillJson = async (route: Route, status: number, payload: unknown) => {
		await route.fulfill({
			status,
			contentType: 'application/json',
			headers: { 'Access-Control-Allow-Origin': '*' },
			body: JSON.stringify(payload),
		});
	};

	await page.route('**/api/v1/**', async (route) => {
		const request = route.request();
		const method = request.method();
		const url = new URL(request.url());
		const pathname = url.pathname.replace(/\/+$/, '');
		requests.push({ method, url: request.url() });

		try {
			if (method === 'OPTIONS') {
				await fulfillJson(route, 200, { success: true, data: {} });
				return;
			}

			if (pathname.endsWith('/api/v1/chat') && method === 'POST') {
				const body = request.postDataJSON() as { message?: string };
				const message = String(body?.message || '').trim();
				if (/lỗi|error|fail/i.test(message)) {
					await fulfillJson(route, 500, {
						success: false,
						error: 'Trợ lý AI tạm thời không khả dụng. Vui lòng thử lại.',
					});
					return;
				}
				const { type, category } = categorizeChat(message);
				const transaction: MockTransaction = {
					_id: `tx-${++idCounter}`,
					amount: parseChatAmount(message),
					description: message,
					type,
					category,
					createdAt: new Date().toISOString(),
				};
				store = [transaction, ...store];
				await fulfillJson(route, 200, {
					success: true,
					data: {
						reply: `💸 Đã thêm ${type === 'income' ? 'Thu nhập' : 'Chi tiêu'}: ${message}`,
					},
				});
				return;
			}

			if (pathname.endsWith('/api/v1/transactions')) {
				if (method === 'GET') {
					const params = url.searchParams;
					const filtered = applyFilters(store, params);
					const sorted = sortTransactions(filtered, params.get('sort'));
					const rawPage = parseInt(params.get('page') || '1', 10);
					const pageNum = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
					const rawLimit = parseInt(params.get('limit') || '10', 10);
					const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 10;
					const total = sorted.length;
					const totalPages = Math.ceil(total / limit);
					const start = (pageNum - 1) * limit;
					await fulfillJson(route, 200, {
						success: true,
						data: {
							data: sorted.slice(start, start + limit),
							total,
							page: pageNum,
							limit,
							totalPages,
							hasNext: pageNum < totalPages,
							hasPrev: pageNum > 1,
						},
					});
					return;
				}

				if (method === 'POST') {
					const body = request.postDataJSON() as Partial<MockTransaction>;
					if (!body || !body.description || !body.amount || !body.type) {
						await fulfillJson(route, 400, { success: false, error: 'Dữ liệu không hợp lệ' });
						return;
					}
					const transaction: MockTransaction = {
						_id: `tx-${++idCounter}`,
						amount: Number(body.amount),
						description: String(body.description),
						type: body.type,
						category: body.category || 'Khác',
						createdAt: new Date().toISOString(),
					};
					store = [transaction, ...store];
					await fulfillJson(route, 201, { success: true, data: { transaction } });
					return;
				}

				if (method === 'PUT') {
					const id = url.searchParams.get('id');
					const body = request.postDataJSON() as Partial<MockTransaction>;
					const index = store.findIndex((tx) => tx._id === id);
					if (index === -1) {
						await fulfillJson(route, 404, { success: false, error: 'Không tìm thấy giao dịch' });
						return;
					}
					const updated: MockTransaction = {
						...store[index],
						...(body.amount !== undefined ? { amount: Number(body.amount) } : {}),
						...(body.description !== undefined ? { description: String(body.description) } : {}),
						...(body.type !== undefined ? { type: body.type } : {}),
						...(body.category !== undefined ? { category: String(body.category) } : {}),
					};
					store = store.map((tx) => (tx._id === id ? updated : tx));
					await fulfillJson(route, 200, { success: true, data: { transaction: updated } });
					return;
				}
			}

			if (pathname.endsWith('/api/v1/transactions/balances') && method === 'GET') {
				const filtered = applyFilters(store, url.searchParams);
				let income = 0;
				let expense = 0;
				for (const tx of filtered) {
					if (tx.type === 'income') income += tx.amount;
					else expense += tx.amount;
				}
				await fulfillJson(route, 200, { success: true, data: { income, expense } });
				return;
			}

			if (pathname.endsWith('/api/v1/transactions/categories') && method === 'GET') {
				const filtered = applyFilters(store, url.searchParams).filter((tx) => tx.type === 'expense');
				const stats: Record<string, number> = {};
				for (const tx of filtered) {
					stats[tx.category] = (stats[tx.category] || 0) + tx.amount;
				}
				await fulfillJson(route, 200, { success: true, data: stats });
				return;
			}

			if (pathname.endsWith('/api/v1/transactions/batch') && method === 'DELETE') {
				const body = request.postDataJSON() as { ids?: string[] };
				const ids = body?.ids || [];
				const before = store.length;
				store = store.filter((tx) => !ids.includes(tx._id));
				const deletedCount = before - store.length;
				await fulfillJson(route, 200, {
					success: true,
					data: {
						message: `Đã xóa thành công ${deletedCount} giao dịch`,
						deletedCount,
					},
				});
				return;
			}

			if (pathname.includes('/api/v1/transactions/') && method === 'DELETE') {
				const id = decodeURIComponent(pathname.split('/').pop() || '');
				const target = store.find((tx) => tx._id === id);
				if (!target) {
					await fulfillJson(route, 404, { success: false, error: 'Không tìm thấy giao dịch để xoá' });
					return;
				}
				store = store.filter((tx) => tx._id !== id);
				await fulfillJson(route, 200, {
					success: true,
					data: { message: 'Đã xóa giao dịch thành công', transaction: target },
				});
				return;
			}

			await fulfillJson(route, 404, { success: false, error: 'Endpoint mock không tồn tại' });
		} catch (error) {
			await fulfillJson(route, 500, {
				success: false,
				error: error instanceof Error ? error.message : 'Mock API error',
			});
		}
	});

	return {
		requests,
		getTransactions: () => store.map((tx) => ({ ...tx })),
	};
}
