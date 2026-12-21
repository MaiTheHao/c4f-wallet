
import {
	DECISION_API_VERSION,
	DECISION_TIMEOUT_MS,
	DEFAULT_DECISION_MODEL,
} from './lib/const/decision';

const isDev = process.env.NODE_ENV === 'development';

const appConfig = {
	api: {
		baseUrl: isDev ? 'http://localhost:3000/' : (process.env.NEXT_PUBLIC_API_BASE_URL || ''),
		prefix: '/api',
		ver: '/v1',
		getFullApiUrl() {
			const url = `${this.baseUrl}${this.prefix}${this.ver}`.replace(/([^:]\/)\/+/g, '$1');
			if (url.startsWith('/')) return url;
			if (!/^https?:\/\//i.test(url))
				throw new Error('Invalid base URL format at app.config.ts - It must start with http:// or https://');
			return url;
		},
		timeout: isDev ? 10000 : 5000,
	},
	google_ai_studio: {
		apiKey: process.env.GOOGLE_AI_STUDIO_API_KEY || '',
		model: process.env.GOOGLE_AI_MODEL || DEFAULT_DECISION_MODEL,
		apiVersion: DECISION_API_VERSION,
		requestTimeoutMs: DECISION_TIMEOUT_MS,
	},
};

export default appConfig;
