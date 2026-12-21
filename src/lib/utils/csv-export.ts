import { Transaction } from '@/lib/types/transaction.types';

const CSV_HEADER = ['Thời gian', 'Loại', 'Danh mục', 'Nội dung', 'Số tiền (VNĐ)'];

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function sanitizeCell(value: string): string {
	return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function escapeCsvCell(value: string): string {
	const safe = sanitizeCell(value);
	if (/[",\r\n]/.test(safe)) {
		return `"${safe.replace(/"/g, '""')}"`;
	}
	return safe;
}

function formatCreatedAt(createdAt: string): string {
	const date = new Date(createdAt);
	if (Number.isNaN(date.getTime())) return createdAt;
	return date.toLocaleString('vi-VN');
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
	const rows: string[] = [CSV_HEADER.map(escapeCsvCell).join(',')];

	for (const tx of transactions) {
		const row = [
			formatCreatedAt(tx.createdAt),
			tx.type === 'income' ? 'Thu nhập' : 'Chi tiêu',
			tx.category,
			tx.description,
			String(tx.amount),
		].map(escapeCsvCell);
		rows.push(row.join(','));
	}

	return `\uFEFF${rows.join('\r\n')}`;
}

export function downloadTransactionsCsv(transactions: Transaction[], filename?: string): void {
	if (typeof document === 'undefined') return;

	const csv = buildTransactionsCsv(transactions);
	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	const dateStamp = new Date().toISOString().slice(0, 10);
	link.href = url;
	link.download = filename || `giao-dich-${dateStamp}.csv`;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
