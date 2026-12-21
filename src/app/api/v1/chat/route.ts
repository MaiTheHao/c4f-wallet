import { NextRequest } from 'next/server';
import { ChatOrchestrator } from '@/lib/services/chat.orchestrator';
import { ChatAnalysisService } from '@/lib/services/chat-analysis.service';
import { TransactionService } from '@/lib/services/transaction.service';
import { ResponseService } from '@/lib/services/response.service';
import { parseChatRequestBody } from '@/lib/context/chat-request';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function OPTIONS() {
	return ResponseService.success({});
}

export async function POST(req: NextRequest) {
	let body: unknown;
	try {
		body = await req.json();
	} catch {
		return ResponseService.badRequest('Yêu cầu không hợp lệ.');
	}

	const parsed = parseChatRequestBody(body);
	if (!parsed.ok) {
		return ResponseService.badRequest('Tin nhắn không hợp lệ.');
	}

	try {
		const chatAnalysisService = ChatAnalysisService.getInstance();
		const transactionService = TransactionService.getInstance();
		const chatOrchestrator = new ChatOrchestrator(chatAnalysisService, transactionService);

		const [error, reply] = await chatOrchestrator.processChat(parsed.message);

		if (error) {
			return ResponseService.internalError(error.message);
		}

		return ResponseService.success({ reply });
	} catch (error: any) {
		return ResponseService.internalError(error?.message || 'Đã xảy ra lỗi');
	}
}
