import { expect, test } from '@playwright/test';
import { MockApiController, setupMockWalletApi } from '../fixtures/mock-api';

let api: MockApiController;

test.beforeEach(async ({ page }) => {
	api = await setupMockWalletApi(page);
	await page.goto('/');
	await expect(page.locator('[data-testid="transaction-row"]').first()).toBeVisible();
});

test('@UC-11 Tìm kiếm theo nội dung (debounced) lọc Bảng và KPI', async ({ page }) => {
	const input = page.getByTestId('filter-search-input');
	await input.pressSequentially('Đổ xăng', { delay: 30 });

	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Đổ xăng' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-100.000 đ');
	await expect(page.getByTestId('kpi-income')).toContainText('+0 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('-100.000 đ');

	await page.waitForTimeout(500);
	const searchRequests = api.requests.filter(
		(request) =>
			request.method === 'GET' &&
			request.url.includes('/api/v1/transactions?') &&
			request.url.includes('search='),
	);
	expect(searchRequests.length).toBe(1);
});

test('@UC-12 Lọc theo Loại và Danh mục', async ({ page }) => {
	await page.getByTestId('filter-type-income').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Lương tháng' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-income')).toContainText('+15.000.000 đ');
	await expect(page.getByTestId('kpi-expense')).toContainText('-0 đ');

	await page.getByTestId('filter-type-expense').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Lương tháng' }),
	).toHaveCount(0);
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toBeVisible();

	await page.getByTestId('filter-type-all').click();
	await page.getByTestId('filter-category-select').selectOption('Ăn uống');
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Cà phê sáng' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Đổ xăng' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-95.000 đ');
	await expect(page.getByTestId('kpi-income')).toContainText('+0 đ');
});

test('@UC-13 Lọc theo Dòng thời gian và đặt lại bằng Xóa bộ lọc', async ({ page }) => {
	await page.getByTestId('filter-time-today').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Giao dịch cũ' }),
	).toHaveCount(0);

	await page.getByTestId('filter-time-week').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Giao dịch cũ' }),
	).toHaveCount(0);

	await page.getByTestId('filter-time-month').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Giao dịch cũ' }),
	).toHaveCount(0);

	await page.getByTestId('filter-time-custom').click();
	await expect(page.getByTestId('filter-date-from')).toBeVisible();
	await expect(page.getByTestId('filter-date-to')).toBeVisible();
	const oldDate = new Date();
	oldDate.setDate(oldDate.getDate() - 60);
	const dateStr = `${oldDate.getFullYear()}-${String(oldDate.getMonth() + 1).padStart(2, '0')}-${String(oldDate.getDate()).padStart(2, '0')}`;
	await page.getByTestId('filter-date-from').fill(dateStr);
	await page.getByTestId('filter-date-to').fill(dateStr);

	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Giao dịch cũ' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toHaveCount(0);

	await page.getByTestId('filter-reset-btn').click();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng phở' }),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Giao dịch cũ' }),
	).toBeVisible();
	await expect(page.getByTestId('filter-date-from')).toHaveCount(0);
});

test('@UC-14 Sắp xếp theo Số tiền, đổi số dòng/trang và chuyển trang', async ({ page }) => {
	const rows = page.locator('[data-testid="transaction-row"]');
	await page.getByTestId('filter-sort-select').selectOption('amount_desc');
	await expect(rows.first()).toContainText('Lương tháng');

	await page.getByTestId('filter-sort-select').selectOption('amount_asc');
	await expect(rows.first()).toContainText('Cà phê sáng');

	await page.getByTestId('page-size-select').selectOption('5');
	await expect(page.getByText('Hiển thị 5 / 7 giao dịch')).toBeVisible();
	await expect(rows).toHaveCount(5);
	await expect(page.getByText('Trang 1 / 2')).toBeVisible();

	await page.getByTestId('pagination-next').click();
	await expect(page.getByText('Trang 2 / 2')).toBeVisible();
	await expect(rows).toHaveCount(2);

	await page.getByTestId('pagination-prev').click();
	await expect(page.getByText('Trang 1 / 2')).toBeVisible();
	await expect(rows).toHaveCount(5);
});
