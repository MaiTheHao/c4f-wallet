import { expect, test } from '@playwright/test';
import { setupMockWalletApi } from '../fixtures/mock-api';

test.beforeEach(async ({ page }) => {
	await setupMockWalletApi(page);
	await page.goto('/');
	await expect(page.getByTestId('hero-kpi-grid')).toBeVisible();
	await expect(page.getByTestId('kpi-balance')).toContainText('12.305.000 đ');
});

test('@UC-15 Gửi giao dịch bằng chip gợi ý nhanh (Quick Prompt)', async ({ page }) => {
	const chip = page
		.locator('[data-testid="chat-quick-prompt"]')
		.filter({ hasText: 'Ăn sáng 35k' });
	await expect(chip).toBeVisible();
	await chip.click();

	await expect(page.getByTestId('chat-interface')).toContainText('Đã thêm');
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn sáng 35k' }),
	).toBeVisible();
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.730.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('12.270.000 đ');
});

test('@UC-16 Gửi câu lệnh ngôn ngữ tự nhiên và đồng bộ Summary + Bảng', async ({ page }) => {
	const chat = page.getByTestId('chat-interface');
	await chat.getByRole('textbox', { name: 'Nhập tin nhắn cho trợ lý AI' }).fill('Ăn tối 90k');
	await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();

	await expect(chat).toContainText('Đã thêm');
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'Ăn tối 90k' }),
	).toBeVisible();
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.785.000 đ');
	await expect(page.getByTestId('kpi-balance')).toContainText('12.215.000 đ');

	await page.getByTestId('summary-tab-categories').click();
	await expect(page.getByTestId('category-top-list')).toContainText('185.000');
});

test('@UC-17 Hiển thị trạng thái lỗi thân thiện và Toast khi AI API lỗi', async ({ page }) => {
	const chat = page.getByTestId('chat-interface');
	await chat.getByRole('textbox', { name: 'Nhập tin nhắn cho trợ lý AI' }).fill('giao dịch lỗi 50k');
	await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();

	await expect(chat).toContainText('Trợ lý AI tạm thời không khả dụng');
	await expect(
		page
			.getByTestId('toast-item')
			.filter({ hasText: 'Trợ lý AI tạm thời không khả dụng' })
			.first(),
	).toBeVisible();
	await expect(
		page.locator('[data-testid="transaction-row"]').filter({ hasText: 'giao dịch lỗi' }),
	).toHaveCount(0);
	await expect(page.getByTestId('kpi-expense')).toContainText('-2.695.000 đ');
});

test('@UC-18 Xóa lịch sử hội thoại AI về trạng thái chào ban đầu', async ({ page }) => {
	const chat = page.getByTestId('chat-interface');
	await chat.getByRole('textbox', { name: 'Nhập tin nhắn cho trợ lý AI' }).fill('Ăn sáng 35k');
	await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
	await expect(chat).toContainText('Đã thêm');
	await expect(page.getByTestId('chat-clear-btn')).toBeVisible();

	await page.getByTestId('chat-clear-btn').click();
	await expect(page.getByTestId('chat-clear-btn')).toHaveCount(0);
	await expect(chat).toContainText('Trợ lý sẵn sàng');
	await expect(page.locator('[data-testid="chat-quick-prompt"]')).toHaveCount(4);
});
