import { NextRequest } from 'next/server';
import { TransactionService } from '@/lib/services/transaction.service';
import { ResponseService } from '@/lib/services/response.service';
import {
	buildTransactionQuery,
	parseCreateTransactionBody,
	parseUpdateTransactionBody,
} from '@/lib/context/transaction-request';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function OPTIONS() {
	return ResponseService.success({});
}

export async function GET(
	request: NextRequest,
	{ params }: { params: Promise<{ slug?: string[] }> },
) {
	const { slug } = await params;
	const transactionService = TransactionService.getInstance();
	const { searchParams } = new URL(request.url);
	const { filter, sort, page, limit } = buildTransactionQuery(searchParams);

	if (slug && slug[0] === 'balances') {
		const [error, balance] = await transactionService.getBalance(filter as any);
		if (error) return ResponseService.badRequest(error.message);
		return ResponseService.success(balance);
	}

	if (slug && slug[0] === 'categories') {
		const [error, stats] = await transactionService.getCategoryStats(filter as any);
		if (error) return ResponseService.badRequest(error.message);
		return ResponseService.success(stats);
	}

	try {
		const [error, result] = await transactionService.getList(filter as any, page, limit, sort);
		if (error) return ResponseService.internalError(error.message);
		return ResponseService.success(result);
	} catch {
		return ResponseService.internalError('Đã xảy ra lỗi');
	}
}

export async function POST(request: NextRequest) {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return ResponseService.badRequest('Yêu cầu không hợp lệ.');
	}

	const parsed = parseCreateTransactionBody(body);
	if (!parsed.ok) {
		return ResponseService.badRequest(parsed.error);
	}

	try {
		const transactionService = TransactionService.getInstance();
		const [error, transaction] = await transactionService.create({
			...parsed.data,
			userId: 'system_user',
		});

		if (error) return ResponseService.badRequest(error.message);
		return ResponseService.created({ transaction });
	} catch {
		return ResponseService.internalError('Đã xảy ra lỗi');
	}
}

export async function PUT(request: NextRequest) {
	try {
		const { searchParams } = new URL(request.url);
		const id = searchParams.get('id');

		if (!id) return ResponseService.badRequest('ID là bắt buộc');

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return ResponseService.badRequest('Yêu cầu không hợp lệ.');
		}

		const parsed = parseUpdateTransactionBody(body);
		if (!parsed.ok) {
			return ResponseService.badRequest(parsed.error);
		}

		const transactionService = TransactionService.getInstance();
		const [error, transaction] = await transactionService.update(id, parsed.data as any);

		if (error) return ResponseService.badRequest(error.message);
		return ResponseService.success({ transaction });
	} catch {
		return ResponseService.internalError('Đã xảy ra lỗi');
	}
}

export async function DELETE(
	request: NextRequest,
	{ params }: { params: Promise<{ slug?: string[] }> },
) {
	const { slug } = await params;

	if (!slug || slug.length === 0) {
		return ResponseService.badRequest('Yêu cầu không hợp lệ');
	}

	const transactionService = TransactionService.getInstance();

	if (slug[0] === 'batch') {
		try {
			const { ids } = await request.json();
			if (!ids || !Array.isArray(ids) || ids.length === 0) {
				return ResponseService.badRequest('Danh sách ID không hợp lệ');
			}
			const [error, result] = await transactionService.deleteBatch(ids);
			if (error) return ResponseService.internalError(error.message);
			return ResponseService.success({
				message: `Đã xóa thành công ${result?.deletedCount || 0} giao dịch`,
				deletedCount: result?.deletedCount || 0,
			});
		} catch {
			return ResponseService.internalError('Đã xảy ra lỗi khi xử lý yêu cầu');
		}
	}

	try {
		const id = slug[0];
		const [error, transaction] = await transactionService.delete(id);
		if (error) return ResponseService.notFound(error.message);
		return ResponseService.success({ message: 'Đã xóa giao dịch thành công', transaction });
	} catch {
		return ResponseService.internalError('Đã xảy ra lỗi');
	}
}
