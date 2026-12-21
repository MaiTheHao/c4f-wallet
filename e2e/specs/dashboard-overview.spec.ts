import { expect, test } from '@playwright/test';
import { setupMockWalletApi } from '../fixtures/mock-api';

test.beforeEach(async ({ page }) => {
	await setupMockWalletApi(page);
	await page.goto('/');
});

test('@UC-01 Hiển thị đúng 4 thẻ KPI từ dữ liệu ban đầu', async ({ page }) => {
	await expect(page.getByTestId('hero-kpi-grid')).toBeVisible();
	await expect(page.getByTestId('kpi-balance')).toContainText('12.305.000 đ');
	await expect(page.getByTestId('kpi-income')).toContainText('+15.000.000 đ');
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.695.000 đ');
	await expect(page.getByTestId('kpi-saving-rate')).toContainText('82.0%');
});

test('@UC-02 Chuyển đổi tab biểu đồ và hiển thị Top danh mục chi tiêu', async ({ page }) => {
	await expect(page.getByTestId('summary-tab-categories')).toBeVisible();
	await page.getByTestId('summary-tab-categories').click();

	await expect(page.getByTestId('category-top-list')).toBeVisible();
	await expect(page.getByTestId('category-top-list')).toContainText('Top danh mục chi tiêu');
	await expect(page.getByTestId('category-top-list')).toContainText('Tiền nhà');
	await expect(page.getByTestId('category-top-item')).toHaveCount(5);

	await page.getByTestId('summary-tab-overview').click();
	await expect(page.getByTestId('summary-chart-overview')).toBeVisible();
});

test('@UC-03 Chuyển đổi Dark Mode và giữ trạng thái sau khi reload', async ({ page }) => {
	const html = page.locator('html');
	await expect(html).not.toHaveClass(/dark/);

	await page.getByTestId('theme-toggle').click();
	await expect(html).toHaveClass(/dark/);
	expect(await page.evaluate(() => localStorage.getItem('c4f-theme'))).toBe('dark');

	await page.reload();
	await expect(page.locator('html')).toHaveClass(/dark/);
	await expect(page.getByTestId('hero-kpi-grid')).toBeVisible();
});

test('@UC-04 Bật chế độ ẩn số tiền và giữ trạng thái sau khi reload', async ({ page }) => {
	await expect(page.getByTestId('kpi-balance')).toContainText('12.305.000 đ');

	await page.getByTestId('privacy-toggle').click();
	await expect(page.getByTestId('kpi-balance')).toContainText('•••••• đ');
	await expect(page.getByTestId('kpi-income')).toContainText('•••••• đ');
	await expect(page.getByTestId('kpi-expense')).toContainText('•••••• đ');
	await expect(page.getByTestId('kpi-saving-rate')).toContainText('82.0%');
	await expect(page.getByTestId('summary-income')).toContainText('•••••• đ');
	await expect(page.getByTestId('tx-amount').first()).toContainText('•••••• đ');
	expect(await page.evaluate(() => localStorage.getItem('c4f-hide-amounts'))).toBe('1');

	await page.reload();
	await expect(page.getByTestId('kpi-balance')).toContainText('•••••• đ');
	await expect(page.getByTestId('kpi-saving-rate')).toContainText('82.0%');
	await expect(page.getByTestId('tx-amount').first()).toContainText('•••••• đ');
});
