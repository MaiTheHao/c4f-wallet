import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { setupMockWalletApi } from '../fixtures/mock-api';

test.beforeEach(async ({ page }) => {
	await setupMockWalletApi(page);
	await page.goto('/');
	await expect(page.locator('[data-testid="transaction-row"]').first()).toBeVisible();
});

test('@UC-05 Thêm giao dịch mới thủ công và đồng bộ bảng, KPI, biểu đồ', async ({ page }) => {
	await page.getByTestId('header-add-tx-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();

	await page.getByTestId('tx-amount-input').fill('75000');
	await page.getByTestId('tx-description-input').fill('Ăn tối');
	await page.getByTestId('tx-category-select').selectOption('Ăn uống');
	await page.getByTestId('tx-submit-btn').click();

	await expect(page.getByTestId('transaction-modal')).toBeHidden();
	await expect(
		page.getByTestId('toast-item').filter({ hasText: 'thành công' }).first(),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn tối' }),
	).toBeVisible();
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.770.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('12.230.000 đ');

	await page.getByTestId('summary-tab-categories').click();
	await expect(page.getByTestId('category-top-list')).toContainText('170.000');
});

test('@UC-06 Validate form thêm giao dịch khi dữ liệu không hợp lệ', async ({ page }) => {
	await page.getByTestId('header-add-tx-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();

	await page.getByTestId('tx-submit-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();
	await expect(page.getByTestId('tx-amount-error')).toContainText('Số tiền phải lớn hơn 0');
	await expect(page.getByTestId('tx-description-error')).toContainText(
		'Nội dung không được để trống',
	);

	await page.getByTestId('tx-amount-input').fill('0');
	await page.getByTestId('tx-description-input').fill('Kiểm tra');
	await page.getByTestId('tx-submit-btn').click();
	await expect(page.getByTestId('tx-amount-error')).toBeVisible();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();
});

test('@UC-07 Chỉnh sửa giao dịch hiện có và đồng bộ lại KPI', async ({ page }) => {
	const row = page
		.locator('[data-testid="transaction-row"]')
		.filter({ hasText: 'Ăn sáng phở' });
	await row.hover();
	await row.getByTestId('edit-tx-btn').click();

	await expect(page.getByTestId('transaction-modal')).toBeVisible();
	await expect(page.getByTestId('tx-amount-input')).toHaveValue('50000');
	await expect(page.getByTestId('tx-description-input')).toHaveValue('Ăn sáng phở');

	await page.getByTestId('tx-amount-input').fill('60000');
	await page.getByTestId('tx-description-input').fill('Ăn sáng sửa');
	await page.getByTestId('tx-category-select').selectOption('Dịch vụ');
	await page.getByTestId('tx-submit-btn').click();

	await expect(page.getByTestId('transaction-modal')).toBeHidden();
	const updatedRow = page
		.locator('[data-testid="transaction-row"]')
		.filter({ hasText: 'Ăn sáng sửa' });
	await expect(updatedRow).toBeVisible();
	await expect(updatedRow).toContainText('Dịch vụ');
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.705.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('12.295.000 đ');
});

test('@UC-08 Xóa một giao dịch qua ConfirmDialog (Hủy và Xác nhận)', async ({ page }) => {
	const row = page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Đổ xăng' });
	await row.hover();
	await row.getByTestId('delete-tx-btn').click();
	await expect(page.getByTestId('confirm-dialog')).toBeVisible();
	await page.getByTestId('confirm-dialog-cancel').click();
	await expect(page.getByTestId('confirm-dialog')).toBeHidden();
	await expect(row).toBeVisible();

	await row.hover();
	await row.getByTestId('delete-tx-btn').click();
	await page.getByTestId('confirm-dialog-accept').click();
	await expect(page.getByTestId('confirm-dialog')).toBeHidden();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Đổ xăng' }),
	).toHaveCount(0);
	await expect(page.getByTestId('toast-item').first()).toBeVisible();
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.595.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('12.405.000 đ');
});

test('@UC-09 Chọn nhiều giao dịch và xóa hàng loạt', async ({ page }) => {
	const rows = page.locator('[data-testid="transaction-row"]');
	const rowMuaAo = rows.filter({ hasText: 'Mua áo' });
	const rowTienNha = rows.filter({ hasText: 'Tiền nhà' });

	await rowMuaAo.getByRole('button', { name: 'Chọn giao dịch' }).click();
	await rowTienNha.getByRole('button', { name: 'Chọn giao dịch' }).click();
	await expect(page.getByText('2 đã chọn')).toBeVisible();

	await page.getByTestId('batch-delete-btn').click();
	await page.getByTestId('confirm-dialog-accept').click();
	await expect(page.getByTestId('confirm-dialog')).toBeHidden();

	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Mua áo' }),
	).toHaveCount(0);
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Tiền nhà' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-495.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('14.505.000 đ');
});

test('@UC-10 Xuất danh sách giao dịch ra file CSV', async ({ page }) => {
	const downloadPromise = page.waitForEvent('download');
	await page.getByTestId('export-csv-btn').click();
	const download = await downloadPromise;

	expect(download.suggestedFilename()).toMatch(/\.csv$/);
	const filePath = await download.path();
	expect(filePath).toBeTruthy();
	const content = fs.readFileSync(filePath as string, 'utf8');
	expect(content.charCodeAt(0)).toBe(0xfeff);
	expect(content).toContain('Thời gian,Loại,Danh mục,Nội dung,Số tiền (VNĐ)');
	expect(content).toContain('Ăn sáng phở');
});
