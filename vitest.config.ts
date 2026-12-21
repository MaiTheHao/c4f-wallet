import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: {
			'@': path.resolve(path.dirname(fileURLToPath(import.meta.url)), './src'),
		},
	},
	test: {
		environment: 'node',
		exclude: ['**/node_modules/**', '**/.next/**', 'e2e/**'],
		env: {
			MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
			GOOGLE_AI_STUDIO_API_KEY: '',
			GOOGLE_AI_MODEL: '',
		},
	},
});
