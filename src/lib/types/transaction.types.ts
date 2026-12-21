export const TRANSACTION_CATEGORIES = [
	'Ăn uống',
	'Đi lại',
	'Dịch vụ',
	'Giải trí',
	'Mua sắm',
	'Sức khỏe',
	'Giáo dục',
	'Tiền lương',
	'Chăm vợ',
	'Tiền nhà',
	'Điện nước',
	'Internet',
	'Xăng xe',
	'Bảo hiểm',
	'Đầu tư',
	'Trả nợ',
	'Cho vay',
	'Biếu tặng',
	'Thưởng',
	'Lãi suất',
	'Làm đẹp',
	'Tinh chỉnh',
	'Khác',
] as const;

export type TransactionCategoryValue = (typeof TRANSACTION_CATEGORIES)[number];

export interface Transaction {
	_id: string;
	amount: number;
	description: string;
	type: 'income' | 'expense';
	category: string;
	createdAt: string;
}

export interface TransactionFormValues {
	amount: number;
	description: string;
	type: 'income' | 'expense';
	category: string;
}

export interface PaginationInfo {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

export interface BalanceInfo {
	income: number;
	expense: number;
	balance: number;
}

export interface ChatMessage {
	type: 'user' | 'bot';
	content: string;
	error?: string;
	timestamp: string;
}
