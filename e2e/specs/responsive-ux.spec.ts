import { expect, test } from '@playwright/test';
import { setupMockWalletApi } from '../fixtures/mock-api';

test('@mobile @UC-19 Trên mobile hiển thị dạng Card và Sửa/Xóa trực tiếp từng giao dịch', async ({
	page,
}) => {
	await setupMockWalletApi(page);
	await page.goto('/');

	const cards = page.locator('[data-testid="transaction-card"]');
	await expect(cards.first()).toBeVisible();
	await expect(page.locator('[data-testid="transaction-row"]').first()).toBeHidden();

	const card = cards.filter({ hasText: 'Ăn sáng phở' });
	await card.getByTestId('mobile-edit-tx-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();
	await expect(page.getByTestId('tx-description-input')).toHaveValue('Ăn sáng phở');
	await page.getByTestId('tx-cancel-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeHidden();

	const xangCard = cards.filter({ hasText: 'Đổ xăng' });
	await xangCard.getByTestId('mobile-delete-tx-btn').click();
	await expect(page.getByTestId('confirm-dialog')).toBeVisible();
	await page.getByTestId('confirm-dialog-accept').click();
	await expect(
		page.locator('[data-testid="transaction-card"]').filter({ hasText: 'Đổ xăng' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.595.000 đ');
});

test('@UC-20 Phím tắt bàn phím / focus tìm kiếm, n mở modal, Esc đóng modal', async ({ page }) => {
	await setupMockWalletApi(page);
	await page.goto('/');
	await expect(page.locator('[data-testid="transaction-row"]').first()).toBeVisible();

	await page.keyboard.press('/');
	await expect(page.getByTestId('filter-search-input')).toBeFocused();

	await page.getByTestId('filter-search-input').blur();
	await page.keyboard.press('n');
	await expect(page.getByTestId('transaction-modal')).toBeVisible();

	await page.keyboard.press('Escape');
	await expect(page.getByTestId('transaction-modal')).toBeHidden();
});

test('@UC-21 Hiển thị Empty State khi chưa có dữ liệu và khi bộ lọc không khớp', async ({
	page,
}) => {
	await setupMockWalletApi(page, []);
	await page.goto('/');
	await expect(page.getByTestId('empty-state')).toBeVisible();
	await expect(page.getByTestId('empty-state')).toContainText('Chưa có giao dịch nào');
	await expect(page.getByTestId('empty-add-tx-btn')).toBeVisible();
	await expect(page.getByTestId('export-csv-btn')).toBeDisabled();

	await page.getByTestId('empty-add-tx-btn').click();
	await expect(page.getByTestId('transaction-modal')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByTestId('transaction-modal')).toBeHidden();

	await setupMockWalletApi(page);
	await page.reload();
	await expect(page.locator('[data-testid="transaction-row"]').first()).toBeVisible();

	await page.getByTestId('filter-search-input').fill('khongtontai');
	await expect(page.getByTestId('empty-state')).toContainText(
		'Không tìm thấy giao dịch phù hợp với bộ lọc',
	);
	await expect(page.getByTestId('empty-reset-filter-btn')).toBeVisible();
	await page.getByTestId('empty-reset-filter-btn').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toBeVisible();
});
