import { describe, expect, it, vi } from 'vitest';
import {
	TransactionCategory,
	TransactionType,
	type TTransaction,
} from '@/lib/models/transaction.model';
import type { ErrorFirst } from '@/lib/types/error-first.type';
import {
	ChatOrchestrator,
} from '@/lib/services/chat.orchestrator';
import type {
	ChatAnalysisResult,
	ChatAnalyzer,
	ChatTransactionDraft,
} from '@/lib/services/chat-analysis.service';
import type { TransactionService } from '@/lib/services/transaction.service';

type CreateInput = Parameters<TransactionService['create']>[0];

function makeDraft(
	overrides: Partial<ChatTransactionDraft> = {},
): ChatTransactionDraft {
	return {
		amount: 50000,
		description: 'Ăn phở',
		type: TransactionType.EXPENSE,
		category: TransactionCategory.AN_UONG,
		...overrides,
	};
}

function fakeAnalyzer(result: ErrorFirst<ChatAnalysisResult>): {
	analyzer: ChatAnalyzer;
	analyzeRequest: ReturnType<typeof vi.fn>;
} {
	const analyzeRequest = vi.fn(
		async (_prompt: string): Promise<ErrorFirst<ChatAnalysisResult>> => result,
	);
	return {
		analyzer: { analyzeRequest },
		analyzeRequest,
	};
}

function fakeTransactionService(
	result?: ErrorFirst<TTransaction>,
): {
	service: Pick<TransactionService, 'create'>;
	create: ReturnType<typeof vi.fn>;
} {
	const create = vi.fn(
		async (data: CreateInput): Promise<ErrorFirst<TTransaction>> =>
			result ?? [null, data as TTransaction],
	);
	return {
		service: { create } as unknown as Pick<TransactionService, 'create'>,
		create,
	};
}

function formatExpected(
	draft: ChatTransactionDraft,
): string {
	const formatter = new Intl.NumberFormat('vi-VN', {
		style: 'currency',
		currency: 'VND',
	});
	const icon = draft.type === TransactionType.INCOME ? '💰' : '💸';
	const label = draft.type === TransactionType.INCOME ? 'Thu nhập' : 'Chi tiêu';
	return `${icon} Đã thêm ${label}: **${formatter.format(draft.amount)}**\n📂 ${draft.category}\n📝 ${draft.description}`;
}

describe('chat orchestrator: transaction creation', () => {
	it('creates an expense transaction once and formats the success reply (O-01)', async () => {
		const draft = makeDraft();
		const { analyzer, analyzeRequest } = fakeAnalyzer([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('Ăn phở 50k');

		expect(error).toBeNull();
		expect(analyzeRequest).toHaveBeenCalledTimes(1);
		expect(analyzeRequest).toHaveBeenCalledWith('Ăn phở 50k');
		expect(create).toHaveBeenCalledTimes(1);
		expect(create).toHaveBeenCalledWith(draft);
		expect(reply).toBe(formatExpected(draft));
		expect(reply).toContain('💸 Đã thêm Chi tiêu:');
	});

	it('creates an income transaction once and formats the success reply (O-02)', async () => {
		const draft = makeDraft({
			amount: 15000000,
			description: 'nhận lương',
			type: TransactionType.INCOME,
			category: TransactionCategory.TIEN_LUONG,
		});
		const { analyzer } = fakeAnalyzer([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('nhận lương 15 triệu');

		expect(error).toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
		expect(create).toHaveBeenCalledWith(draft);
		expect(reply).toBe(formatExpected(draft));
		expect(reply).toContain('💰 Đã thêm Thu nhập:');
	});
});

describe('chat orchestrator: non-transaction and fallback paths', () => {
	it('returns the analyzer reply without creating a transaction', async () => {
		const { analyzer } = fakeAnalyzer([
			null,
			{ is_transaction: false, reply: 'Xin chào, tôi là trợ lý.' },
		]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('xin chào');

		expect(error).toBeNull();
		expect(reply).toBe('Xin chào, tôi là trợ lý.');
		expect(create).not.toHaveBeenCalled();
	});

	it('uses the fallback reply when no reply is provided', async () => {
		for (const result of [
			{ is_transaction: false, reply: null },
			{ is_transaction: false, reply: '' },
		] as ChatAnalysisResult[]) {
			const { analyzer } = fakeAnalyzer([null, result]);
			const { service, create } = fakeTransactionService();
			const orchestrator = new ChatOrchestrator(analyzer, service);

			const [error, reply] = await orchestrator.processChat('...');

			expect(error).toBeNull();
			expect(reply).toBe('Xin lỗi, tôi không hiểu ý bạn.');
			expect(create).not.toHaveBeenCalled();
		}
	});

	it('does not create when is_transaction is true but transaction is missing', async () => {
		const { analyzer } = fakeAnalyzer([
			null,
			{ is_transaction: true, transaction: null, reply: 'Cần thêm thông tin.' },
		]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('mua gì đó 100k');

		expect(error).toBeNull();
		expect(reply).toBe('Cần thêm thông tin.');
		expect(create).not.toHaveBeenCalled();
	});
});

describe('chat orchestrator: error propagation', () => {
	it('propagates analyzer errors and does not create', async () => {
		const analyzerError = new Error('Phản hồi phân tích không hợp lệ.');
		const { analyzer } = fakeAnalyzer([analyzerError, null]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('ăn phở 50k');

		expect(error).toBe(analyzerError);
		expect(reply).toBeNull();
		expect(create).not.toHaveBeenCalled();
	});

	it('returns an error when the analyzer yields no result', async () => {
		const { analyzer } = fakeAnalyzer([null, null]);
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('ăn phở 50k');

		expect(error).toBeInstanceOf(Error);
		expect(error?.message).toBe('Không xử lý được yêu cầu.');
		expect(reply).toBeNull();
		expect(create).not.toHaveBeenCalled();
	});

	it('catches thrown analyzer errors', async () => {
		const analyzeRequest = vi.fn(async (_prompt: string) => {
			throw new Error('unexpected analyzer throw');
		});
		const { service, create } = fakeTransactionService();
		const orchestrator = new ChatOrchestrator(
			{ analyzeRequest } as ChatAnalyzer,
			service,
		);

		const [error, reply] = await orchestrator.processChat('ăn phở 50k');

		expect(error).toBeInstanceOf(Error);
		expect(error?.message).toBe('unexpected analyzer throw');
		expect(reply).toBeNull();
		expect(create).not.toHaveBeenCalled();
	});

	it('propagates transaction creation errors and attempts creation once', async () => {
		const draft = makeDraft();
		const createError = new Error('Không thể lưu giao dịch');
		const { analyzer } = fakeAnalyzer([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		const { service, create } = fakeTransactionService([
			createError,
			null,
		]);
		const orchestrator = new ChatOrchestrator(analyzer, service);

		const [error, reply] = await orchestrator.processChat('Ăn phở 50k');

		expect(error).toBe(createError);
		expect(reply).toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
	});

	it('catches thrown transaction creation errors', async () => {
		const draft = makeDraft();
		const { analyzer } = fakeAnalyzer([
			null,
			{ is_transaction: true, transaction: draft, reply: null },
		]);
		const create = vi.fn(async (_data: CreateInput) => {
			throw new Error('database unavailable');
		});
		const orchestrator = new ChatOrchestrator(analyzer, {
			create,
		} as unknown as Pick<TransactionService, 'create'>);

		const [error, reply] = await orchestrator.processChat('Ăn phở 50k');

		expect(error).toBeInstanceOf(Error);
		expect(error?.message).toBe('database unavailable');
		expect(reply).toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
	});
});
