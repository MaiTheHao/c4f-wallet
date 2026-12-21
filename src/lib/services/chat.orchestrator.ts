import type { ChatAnalyzer, ChatTransactionDraft } from './chat-analysis.service';
import type { TransactionService } from './transaction.service';
import { TransactionType } from '@/lib/models/transaction.model';
import { ErrorFirst } from '@/lib/types/error-first.type';

export class ChatOrchestrator {
	constructor(
		private readonly analyzer: ChatAnalyzer,
		private readonly transactionService: Pick<TransactionService, 'create'>,
	) {}

	async processChat(prompt: string): Promise<ErrorFirst<string>> {
		try {
			const [analysisError, result] = await this.analyzer.analyzeRequest(prompt);

			if (analysisError) return [analysisError, null];
			if (!result) return [new Error('Không xử lý được yêu cầu.'), null];

			if (result.is_transaction && result.transaction) {
				return await this.handleTransaction(result.transaction);
			}

			return [null, result.reply || 'Xin lỗi, tôi không hiểu ý bạn.'];
		} catch (error) {
			const err = error instanceof Error ? error : new Error('Lỗi hệ thống');
			return [err, null];
		}
	}

	private async handleTransaction(
		transactionData: ChatTransactionDraft,
	): Promise<ErrorFirst<string>> {
		const [createError] = await this.transactionService.create(transactionData);
		if (createError) return [createError, null];

		return [null, this.formatSuccessMessage(transactionData)];
	}

	private formatSuccessMessage(t: ChatTransactionDraft): string {
		const formatter = new Intl.NumberFormat('vi-VN', {
			style: 'currency',
			currency: 'VND',
		});
		const icon = t.type === TransactionType.INCOME ? '💰' : '💸';
		const label = t.type === TransactionType.INCOME ? 'Thu nhập' : 'Chi tiêu';

		return `${icon} Đã thêm ${label}: **${formatter.format(t.amount)}**\n📂 ${t.category}\n📝 ${t.description}`;
	}
}
