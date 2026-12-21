import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
	testDir: './e2e/specs',
	fullyParallel: true,
	retries: process.env.CI ? 2 : 0,
	reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
	use: {
		baseURL: BASE_URL,
		screenshot: 'only-on-failure',
		trace: 'on-first-retry',
	},
	projects: [
		{
			name: 'desktop-chromium',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1280, height: 800 },
			},
			grepInvert: /@mobile/,
		},
		{
			name: 'mobile-chromium',
			use: {
				...devices['Pixel 7'],
				viewport: { width: 390, height: 844 },
			},
			grep: /@mobile/,
		},
	],
	webServer: {
		command: `sh -c "pnpm build && rm -rf .next/standalone/.next/static && cp -r .next/static .next/standalone/.next/static && PORT=${PORT} HOSTNAME=127.0.0.1 node .next/standalone/server.js"`,
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
		timeout: 180000,
		env: {
			MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
		},
	},
});
