import { z } from 'zod';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import { TransactionCategory, TransactionType } from '@/lib/models/transaction.model';
import { AMOUNT_MAX, AMOUNT_MIN, DESCRIPTION_MAX_LENGTH } from '@/lib/const/decision';

dayjs.extend(isoWeek);

export type TransactionSort = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
export type TransactionTimeRange = 'all' | 'today' | 'week' | 'month' | 'custom';

export interface CreateTransactionInput {
	amount: number;
	description: string;
	type: TransactionType;
	category: TransactionCategory;
}

export type UpdateTransactionInput = Partial<CreateTransactionInput>;

export type ParseTransactionBodyResult<T> =
	| { ok: true; data: T }
	| { ok: false; error: string };

const typeValues = Object.values(TransactionType) as [TransactionType, ...TransactionType[]];
const categoryValues = Object.values(TransactionCategory) as [TransactionCategory, ...TransactionCategory[]];

const amountSchema = z
	.number({ error: 'Số tiền không hợp lệ' })
	.int('Số tiền phải là số nguyên')
	.min(AMOUNT_MIN, `Số tiền phải lớn hơn hoặc bằng ${AMOUNT_MIN}`)
	.max(AMOUNT_MAX, 'Số tiền vượt quá giới hạn cho phép');

const descriptionSchema = z
	.string({ error: 'Nội dung không hợp lệ' })
	.trim()
	.min(1, 'Nội dung không được để trống')
	.max(DESCRIPTION_MAX_LENGTH, `Nội dung tối đa ${DESCRIPTION_MAX_LENGTH} ký tự`);

const typeSchema = z.enum(typeValues, { error: 'Loại giao dịch không hợp lệ' });
const categorySchema = z.enum(categoryValues, { error: 'Danh mục không hợp lệ' });

const zCreateTransactionBody = z.object({
	amount: amountSchema,
	description: descriptionSchema,
	type: typeSchema,
	category: categorySchema.default(TransactionCategory.KHAC),
});

const zUpdateTransactionBody = z
	.object({
		amount: amountSchema,
		description: descriptionSchema,
		type: typeSchema,
		category: categorySchema,
	})
	.partial()
	.refine((data) => Object.keys(data).length > 0, {
		message: 'Cần ít nhất một trường để cập nhật',
	});

function firstErrorMessage(error: z.ZodError): string {
	return error.issues[0]?.message || 'Dữ liệu không hợp lệ';
}

export function parseCreateTransactionBody(
	body: unknown,
): ParseTransactionBodyResult<CreateTransactionInput> {
	try {
		const result = zCreateTransactionBody.safeParse(body);
		if (!result.success) {
			return { ok: false, error: firstErrorMessage(result.error) };
		}
		return { ok: true, data: result.data };
	} catch {
		return { ok: false, error: 'Dữ liệu không hợp lệ' };
	}
}

export function parseUpdateTransactionBody(
	body: unknown,
): ParseTransactionBodyResult<UpdateTransactionInput> {
	try {
		const result = zUpdateTransactionBody.safeParse(body);
		if (!result.success) {
			return { ok: false, error: firstErrorMessage(result.error) };
		}
		return { ok: true, data: result.data };
	} catch {
		return { ok: false, error: 'Dữ liệu không hợp lệ' };
	}
}

export function escapeRegex(input: string): string {
	return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SEARCH_MAX_LENGTH = 100;

const SORT_MAP: Record<TransactionSort, Record<string, 1 | -1>> = {
	newest: { createdAt: -1 },
	oldest: { createdAt: 1 },
	amount_desc: { amount: -1, createdAt: -1 },
	amount_asc: { amount: 1, createdAt: -1 },
};

function parseStrictDate(value: string): dayjs.Dayjs | null {
	if (!DATE_PATTERN.test(value)) return null;
	const parsed = dayjs(value);
	if (!parsed.isValid() || parsed.format('YYYY-MM-DD') !== value) return null;
	return parsed;
}

export function buildTransactionQuery(searchParams: URLSearchParams): {
	filter: Record<string, unknown>;
	sort: Record<string, 1 | -1>;
	page: number;
	limit: number;
} {
	const filter: Record<string, unknown> = {
		userId: searchParams.get('userId') || 'system_user',
	};

	const timeRange = searchParams.get('timeRange');
	if (timeRange === 'today') {
		filter.createdAt = {
			$gte: dayjs().startOf('day').toDate(),
			$lte: dayjs().endOf('day').toDate(),
		};
	} else if (timeRange === 'week') {
		filter.createdAt = {
			$gte: dayjs().startOf('isoWeek').toDate(),
			$lte: dayjs().endOf('isoWeek').toDate(),
		};
	} else if (timeRange === 'month') {
		filter.createdAt = {
			$gte: dayjs().startOf('month').toDate(),
			$lte: dayjs().endOf('month').toDate(),
		};
	} else if (timeRange === 'custom') {
		const fromRaw = searchParams.get('from');
		const toRaw = searchParams.get('to');
		const range: { $gte?: Date; $lte?: Date } = {};

		if (fromRaw) {
			const from = parseStrictDate(fromRaw);
			if (from) range.$gte = from.startOf('day').toDate();
		}
		if (toRaw) {
			const to = parseStrictDate(toRaw);
			if (to) range.$lte = to.endOf('day').toDate();
		}

		if (range.$gte || range.$lte) {
			filter.createdAt = range;
		}
	}

	const type = searchParams.get('type');
	if (type === TransactionType.INCOME || type === TransactionType.EXPENSE) {
		filter.type = type;
	}

	const category = searchParams.get('category');
	if (category && (Object.values(TransactionCategory) as string[]).includes(category)) {
		filter.category = category;
	}

	const search = searchParams.get('search');
	if (search && search.trim() !== '') {
		const term = search.trim().slice(0, SEARCH_MAX_LENGTH);
		if (term !== '') {
			filter.description = { $regex: escapeRegex(term), $options: 'i' };
		}
	}

	const sortKey = searchParams.get('sort') as TransactionSort | null;
	const sort = (sortKey && SORT_MAP[sortKey]) || SORT_MAP.newest;

	const rawPage = parseInt(searchParams.get('page') || '1', 10);
	const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

	const rawLimit = parseInt(searchParams.get('limit') || '10', 10);
	const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 10;

	return { filter, sort, page, limit };
}
