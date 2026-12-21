import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST, OPTIONS } from '@/app/api/v1/chat/route';
import { ChatAnalysisService } from '@/lib/services/chat-analysis.service';
import { TransactionService } from '@/lib/services/transaction.service';
import {
	TransactionCategory,
	TransactionType,
} from '@/lib/models/transaction.model';

vi.mock('@/lib/services/chat-analysis.service', () => ({
	ChatAnalysisService: { getInstance: vi.fn() },
}));

vi.mock('@/lib/services/transaction.service', () => ({
	TransactionService: { getInstance: vi.fn() },
}));

const analyzeRequest = vi.fn();
const create = vi.fn();

const CHAT_URL = 'http://localhost/api/v1/chat';

const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
	throw new Error('Network access is disabled in tests');
});

interface RouteResponse {
	status: number;
	body: Record<string, unknown>;
	headers: Headers;
}

async function sendRawPost(rawBody: string): Promise<RouteResponse> {
	const req = new NextRequest(CHAT_URL, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: rawBody,
	});
	const res = await POST(req);
	return {
		status: res.status,
		body: (await res.json()) as Record<string, unknown>,
		headers: res.headers,
	};
}

async function sendPost(body: unknown): Promise<RouteResponse> {
	return sendRawPost(JSON.stringify(body));
}

function expectCorsHeaders(headers: Headers): void {
	expect(headers.get('Access-Control-Allow-Origin')).toBe('*');
	expect(headers.get('Access-Control-Allow-Methods')).toContain('POST');
	expect(headers.get('Access-Control-Allow-Methods')).toContain('OPTIONS');
	expect(headers.get('Access-Control-Allow-Headers')).toContain('Content-Type');
	expect(headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
}

beforeEach(() => {
	vi.mocked(ChatAnalysisService.getInstance).mockReset();
	vi.mocked(TransactionService.getInstance).mockReset();
	analyzeRequest.mockReset();
	create.mockReset();

	vi.mocked(ChatAnalysisService.getInstance).mockReturnValue({
		analyzeRequest,
	} as unknown as ChatAnalysisService);
	vi.mocked(TransactionService.getInstance).mockReturnValue({
		create,
	} as unknown as TransactionService);

	analyzeRequest.mockResolvedValue([
		null,
		{ is_transaction: false, reply: 'Xin chào, tôi là trợ lý.' },
	]);
	create.mockResolvedValue([null, {}]);
});

afterEach(() => {
	expect(fetchSpy).not.toHaveBeenCalled();
});

describe('POST /api/v1/chat: validation before services', () => {
	it('returns 400 for malformed JSON without constructing services', async () => {
		const res = await sendRawPost('{"message":');

		expect(res.status).toBe(400);
		expect(res.body).toEqual({
			success: false,
			error: 'Yêu cầu không hợp lệ.',
		});
		expect(res.body).not.toHaveProperty('data');
		expectCorsHeaders(res.headers);
		expect(ChatAnalysisService.getInstance).not.toHaveBeenCalled();
		expect(TransactionService.getInstance).not.toHaveBeenCalled();
		expect(analyzeRequest).not.toHaveBeenCalled();
		expect(create).not.toHaveBeenCalled();
	});

	it('returns 400 for every invalid body shape without constructing services', async () => {
		const invalidBodies: unknown[] = [
			{},
			{ message: '' },
			{ message: '   ' },
			{ message: 123 },
			{ message: null },
			{ message: ['a'] },
			{ message: { text: 'a' } },
			{ message: 'a'.repeat(1001) },
			null,
			[],
			'hello',
			42,
		];

		for (const body of invalidBodies) {
			vi.mocked(ChatAnalysisService.getInstance).mockClear();
			vi.mocked(TransactionService.getInstance).mockClear();
			analyzeRequest.mockClear();
			create.mockClear();

			const res = await sendPost(body);

			expect(res.status).toBe(400);
			expect(res.body).toEqual({
				success: false,
				error: 'Tin nhắn không hợp lệ.',
			});
			expect(res.body).not.toHaveProperty('data');
			expectCorsHeaders(res.headers);
			expect(ChatAnalysisService.getInstance).not.toHaveBeenCalled();
			expect(TransactionService.getInstance).not.toHaveBeenCalled();
			expect(analyzeRequest).not.toHaveBeenCalled();
			expect(create).not.toHaveBeenCalled();
		}
	});

	it('accepts message lengths 1 and 1000 and passes trimmed text to the analyzer', async () => {
		for (const message of ['a', 'a'.repeat(1000)]) {
			vi.mocked(ChatAnalysisService.getInstance).mockClear();
			vi.mocked(TransactionService.getInstance).mockClear();
			analyzeRequest.mockClear();
			create.mockClear();
			analyzeRequest.mockResolvedValue([
				null,
				{ is_transaction: false, reply: 'ok' },
			]);

			const res = await sendPost({ message });

			expect(res.status).toBe(200);
			expect(res.body).toEqual({ success: true, data: { reply: 'ok' } });
			expect(ChatAnalysisService.getInstance).toHaveBeenCalledTimes(1);
			expect(TransactionService.getInstance).toHaveBeenCalledTimes(1);
			expect(analyzeRequest).toHaveBeenLastCalledWith(message);
			expect(create).not.toHaveBeenCalled();
			expectCorsHeaders(res.headers);
		}

		analyzeRequest.mockClear();
		analyzeRequest.mockResolvedValue([
			null,
			{ is_transaction: false, reply: 'ok' },
		]);
		const trimmed = await sendPost({ message: '  ăn phở 50k  ' });
		expect(trimmed.status).toBe(200);
		expect(analyzeRequest).toHaveBeenCalledWith('ăn phở 50k');
	});
});

describe('POST /api/v1/chat: success and error envelopes', () => {
	it('returns the unchanged success envelope for chat replies', async () => {
		const res = await sendPost({ message: 'xin chào' });

		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			success: true,
			data: { reply: 'Xin chào, tôi là trợ lý.' },
		});
		expect(res.body).not.toHaveProperty('error');
		expect(analyzeRequest).toHaveBeenCalledWith('xin chào');
		expect(create).not.toHaveBeenCalled();
		expectCorsHeaders(res.headers);
	});

	it('creates a transaction once and returns the formatted success reply', async () => {
		const draft = {
			amount: 50000,
			description: 'Ăn phở',
			type: TransactionType.EXPENSE,
			category: TransactionCategory.AN_UONG,
		};
		analyzeRequest.mockResolvedValue([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		create.mockResolvedValue([null, draft]);

		const res = await sendPost({ message: 'Ăn phở 50k' });

		const formatter = new Intl.NumberFormat('vi-VN', {
			style: 'currency',
			currency: 'VND',
		});
		const expectedReply = `💸 Đã thêm Chi tiêu: **${formatter.format(50000)}**\n📂 ${TransactionCategory.AN_UONG}\n📝 Ăn phở`;

		expect(res.status).toBe(200);
		expect(create).toHaveBeenCalledTimes(1);
		expect(create).toHaveBeenCalledWith(draft);
		expect(res.body).toEqual({
			success: true,
			data: { reply: expectedReply },
		});
		expectCorsHeaders(res.headers);
	});

	it('returns a 500 error envelope when analysis fails and does not create', async () => {
		analyzeRequest.mockResolvedValue([
			new Error('Phản hồi phân tích không hợp lệ.'),
			null,
		]);

		const res = await sendPost({ message: 'ăn phở 50k' });

		expect(res.status).toBe(500);
		expect(res.body).toEqual({
			success: false,
			error: 'Phản hồi phân tích không hợp lệ.',
		});
		expect(res.body).not.toHaveProperty('data');
		expect(analyzeRequest).toHaveBeenCalledTimes(1);
		expect(create).not.toHaveBeenCalled();
		expectCorsHeaders(res.headers);
	});

	it('returns a 500 error envelope when transaction creation fails', async () => {
		const draft = {
			amount: 50000,
			description: 'Ăn phở',
			type: TransactionType.EXPENSE,
			category: TransactionCategory.AN_UONG,
		};
		analyzeRequest.mockResolvedValue([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		create.mockResolvedValue([new Error('Không thể lưu giao dịch'), null]);

		const res = await sendPost({ message: 'Ăn phở 50k' });

		expect(res.status).toBe(500);
		expect(res.body).toEqual({
			success: false,
			error: 'Không thể lưu giao dịch',
		});
		expect(res.body).not.toHaveProperty('data');
		expect(create).toHaveBeenCalledTimes(1);
		expectCorsHeaders(res.headers);
	});
});

describe('OPTIONS /api/v1/chat', () => {
	it('keeps the existing 200 success response and CORS headers', async () => {
		const res = await OPTIONS();

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ success: true, data: {} });
		expectCorsHeaders(res.headers);
		expect(ChatAnalysisService.getInstance).not.toHaveBeenCalled();
		expect(TransactionService.getInstance).not.toHaveBeenCalled();
	});
});
