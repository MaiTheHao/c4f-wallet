import { describe, expect, it } from 'vitest';
import { buildTransactionsCsv } from '@/lib/utils/csv-export';
import { Transaction } from '@/lib/types/transaction.types';

const baseTx: Transaction = {
	_id: '1',
	amount: 50000,
	description: 'Ăn phở',
	type: 'expense',
	category: 'Ăn uống',
	createdAt: '2026-01-15T10:30:00.000Z',
};

describe('buildTransactionsCsv', () => {
	it('starts with UTF-8 BOM and includes the exact header', () => {
		const csv = buildTransactionsCsv([]);
		expect(csv.charCodeAt(0)).toBe(0xfeff);
		const lines = csv.slice(1).split('\r\n');
		expect(lines[0]).toBe('Thời gian,Loại,Danh mục,Nội dung,Số tiền (VNĐ)');
		expect(lines).toHaveLength(1);
	});

	it('preserves Vietnamese descriptions and maps type labels', () => {
		const csv = buildTransactionsCsv([baseTx, { ...baseTx, _id: '2', type: 'income', description: 'Lương tháng', amount: 15000000 }]);
		expect(csv).toContain('Ăn phở');
		expect(csv).toContain('Lương tháng');
		expect(csv).toContain('Chi tiêu');
		expect(csv).toContain('Thu nhập');
		expect(csv).toContain('Ăn uống');
		expect(csv).toContain('50000');
		expect(csv).toContain('15000000');
	});

	it('escapes commas and double quotes per RFC 4180', () => {
		const csv = buildTransactionsCsv([
			{ ...baseTx, description: 'Ăn sáng, cà phê "đặc biệt"' },
		]);
		expect(csv).toContain('"Ăn sáng, cà phê ""đặc biệt"""');
	});

	it('neutralizes CSV formula injection payloads with a leading apostrophe (RF2)', () => {
		const payloads = ['=SUM(A1)', '+cmd|calc', '-1+1', '@SUM(A1)'];
		for (const payload of payloads) {
			const csv = buildTransactionsCsv([{ ...baseTx, description: payload }]);
			expect(csv).toContain(`'${payload}`);
		}
	});

	it('handles multiline descriptions safely', () => {
		const csv = buildTransactionsCsv([{ ...baseTx, description: 'Dòng 1\nDòng 2' }]);
		expect(csv).toContain('"Dòng 1\nDòng 2"');
	});
});
