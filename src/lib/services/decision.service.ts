import { GoogleGenAI, type Decisions } from '@google/genai';
import { z } from 'zod';
import appConfig from '@/app.config';
import { ErrorFirst } from '@/lib/types/error-first.type';
import {
	CONFIDENCE_TOLERANCE,
	PROBABILITY_SUM_TOLERANCE,
} from '@/lib/const/decision';
import {
	CATEGORY_OPTION_KEYS,
	DECISION_QUESTION_KEYS,
	DECISION_QUESTIONS,
	TYPE_OPTION_KEYS,
	type CategoryOptionKey,
	type TypeOptionKey,
} from '@/lib/context/decision-questions';

const FLOAT_EPSILON = 1e-9;
const DECISION_MODEL_PATTERN = /^gemini-decision-[0-9]+$/;

const MESSAGE_MISSING_API_KEY = 'Chưa cấu hình khóa API cho dịch vụ phân tích.';
const MESSAGE_INVALID_MODEL =
	'Cấu hình mô hình phân tích không hợp lệ. Vui lòng đặt GOOGLE_AI_MODEL=gemini-decision-2.';
const MESSAGE_BLOCKED_CONTENT = 'Yêu cầu bị từ chối bởi bộ lọc nội dung.';
const MESSAGE_MALFORMED = 'Phản hồi phân tích không hợp lệ.';
const MESSAGE_TIMEOUT = 'Dịch vụ phân tích phản hồi quá lâu. Vui lòng thử lại.';
const MESSAGE_SAFETY_BLOCKED = 'Yêu cầu bị từ chối bởi bộ lọc an toàn.';
const MESSAGE_CONFIG =
	'Dịch vụ phân tích chưa được cấu hình đúng. Vui lòng kiểm tra GOOGLE_AI_STUDIO_API_KEY và GOOGLE_AI_MODEL.';
const MESSAGE_UNAVAILABLE =
	'Dịch vụ phân tích đang tạm thời không khả dụng. Vui lòng thử lại.';
const MESSAGE_CONNECTIVITY = 'Không thể kết nối dịch vụ phân tích. Vui lòng thử lại.';

const SAFETY_CODE_PATTERN =
	/^(safety|prohibited_content|blocklist|image_safety|content_blocked)$/i;
const SAFETY_CODE_MESSAGE_PATTERN =
	/\b(safety|prohibited_content|blocklist|image_safety|content_blocked)\b/i;
const TIMEOUT_ERROR_NAMES = new Set([
	'APIConnectionTimeoutError',
	'RequestTimeoutError',
	'APIUserAbortError',
	'RequestAbortedError',
]);
const TIMEOUT_MESSAGE_PATTERN = /timed out|timeout|aborted/i;

export interface DecisionEvaluation {
	intent: {
		noul: number;
		confidence: number;
	};
	type: {
		choice: TypeOptionKey;
		confidence: number;
		probabilities: Record<TypeOptionKey, number>;
	};
	category: {
		choice: CategoryOptionKey;
		confidence: number;
		probabilities: Record<CategoryOptionKey, number>;
	};
}

export interface DecisionsClientLike {
	decisions: {
		create(
			params: Decisions.CreateDecisionRequest,
			options?: { timeout_ms?: number; retries?: { strategy: 'none' } },
		): Promise<Decisions.CreateDecisionResponse>;
	};
}

export interface DecisionServiceOptions {
	client?: DecisionsClientLike;
	apiKey?: string;
	model?: string;
	timeoutMs?: number;
}

export interface DecisionEvaluator {
	evaluate(input: string): Promise<ErrorFirst<DecisionEvaluation>>;
}

const zUnitInterval = z.number().refine(
	(value) => Number.isFinite(value) && value >= 0 && value <= 1,
	{ message: 'Expected a finite number in [0, 1]' },
);

const zTypeProbabilityMap = z
	.object(
		Object.fromEntries(
			TYPE_OPTION_KEYS.map((key) => [key, zUnitInterval]),
		) as Record<TypeOptionKey, typeof zUnitInterval>,
	)
	.strict();

const zCategoryProbabilityMap = z
	.object(
		Object.fromEntries(
			CATEGORY_OPTION_KEYS.map((key) => [key, zUnitInterval]),
		) as Record<CategoryOptionKey, typeof zUnitInterval>,
	)
	.strict();

const zNoulAnswer = z.object({
	type: z.literal('noul'),
	noul: zUnitInterval,
	confidence: zUnitInterval,
});

const zTypeChoiceAnswer = z.object({
	type: z.literal('choice'),
	choice: z.string(),
	confidence: zUnitInterval,
	probabilities: zTypeProbabilityMap,
});

const zCategoryChoiceAnswer = z.object({
	type: z.literal('choice'),
	choice: z.string(),
	confidence: zUnitInterval,
	probabilities: zCategoryProbabilityMap,
});

const zDecisionResponse = z.object({
	answers: z.unknown().optional(),
	prompt_feedback: z.unknown().optional(),
	usage: z.unknown().optional(),
});

type ValidatedChoice = {
	choice: string;
	confidence: number;
	probabilities: Record<string, number>;
};

type ValidateResponseResult =
	| { ok: true; evaluation: DecisionEvaluation }
	| { ok: false; kind: 'blocked' | 'malformed' };

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function safeGet(value: unknown, path: readonly string[]): unknown {
	let current = value;
	for (const key of path) {
		if (!isRecord(current)) {
			return undefined;
		}
		try {
			current = current[key];
		} catch {
			return undefined;
		}
	}
	return current;
}

function tryParseJson(value: string): unknown {
	try {
		return JSON.parse(value);
	} catch {
		return undefined;
	}
}

function normalizeCodeValue(value: unknown): string | undefined {
	if (typeof value === 'string') {
		const normalized = value.trim().replace(/[\u0000-\u001f\u007f]/g, '');
		if (normalized.length === 0) {
			return undefined;
		}
		return normalized.slice(0, 64);
	}
	if (typeof value === 'number' && Number.isFinite(value)) {
		return String(value).slice(0, 64);
	}
	return undefined;
}

function readRawMessage(error: unknown): string | undefined {
	if (typeof error === 'string') {
		return error;
	}
	const message = safeGet(error, ['message']);
	return typeof message === 'string' ? message : undefined;
}

function extractSafeName(error: unknown): string {
	const rawName = safeGet(error, ['name']);
	if (
		typeof rawName === 'string' &&
		/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(rawName)
	) {
		return rawName;
	}
	if (error instanceof Error && /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(error.name)) {
		return error.name;
	}
	return 'Error';
}

function extractStatus(error: unknown): number | undefined {
	for (const key of ['status', 'statusCode']) {
		const value = safeGet(error, [key]);
		if (typeof value === 'number' && Number.isInteger(value)) {
			return value;
		}
		if (typeof value === 'string' && /^\d{3}$/.test(value)) {
			return Number(value);
		}
	}
	return undefined;
}

function extractIndependentStatusCode(error: unknown): number | undefined {
	const value = safeGet(error, ['statusCode']);
	if (typeof value === 'number' && Number.isInteger(value)) {
		return value;
	}
	if (typeof value === 'string' && /^\d{3}$/.test(value)) {
		return Number(value);
	}
	return undefined;
}

function extractCode(error: unknown): string | undefined {
	const candidates: unknown[] = [
		safeGet(error, ['error', 'code']),
		safeGet(error, ['body', 'error', 'code']),
		safeGet(error, ['code']),
	];

	const body = safeGet(error, ['body']);
	let parsedBody: unknown;
	if (typeof body === 'string') {
		parsedBody = tryParseJson(body);
		candidates.push(
			safeGet(parsedBody, ['error', 'code']),
			safeGet(parsedBody, ['code']),
		);
	}

	const nestedError = safeGet(error, ['error']);
	if (typeof nestedError === 'string') {
		const parsedError = tryParseJson(nestedError);
		candidates.push(
			safeGet(parsedError, ['error', 'code']),
			safeGet(parsedError, ['code']),
		);
	}

	for (const candidate of candidates) {
		const normalized = normalizeCodeValue(candidate);
		if (normalized !== undefined) {
			return normalized;
		}
	}

	const message = readRawMessage(error);
	if (message) {
		const match = SAFETY_CODE_MESSAGE_PATTERN.exec(message.slice(0, 2048));
		if (match) {
			return match[1].toLowerCase().slice(0, 64);
		}
	}

	if (typeof body === 'string') {
		const match = SAFETY_CODE_MESSAGE_PATTERN.exec(body.slice(0, 2048));
		if (match) {
			return match[1].toLowerCase().slice(0, 64);
		}
	}

	return undefined;
}

function isTimeoutFailure(error: unknown): boolean {
	const name = extractSafeName(error);
	if (TIMEOUT_ERROR_NAMES.has(name)) {
		return true;
	}
	const message = readRawMessage(error);
	return message !== undefined && TIMEOUT_MESSAGE_PATTERN.test(message.slice(0, 2048));
}

function classifyProviderError(error: unknown): string {
	const name = extractSafeName(error);
	const status = extractStatus(error);
	const statusCode = extractIndependentStatusCode(error);
	const code = extractCode(error);

	let safeMessage: string;
	if (isTimeoutFailure(error)) {
		safeMessage = MESSAGE_TIMEOUT;
	} else if (status === 400 && code !== undefined && SAFETY_CODE_PATTERN.test(code)) {
		safeMessage = MESSAGE_SAFETY_BLOCKED;
	} else if (
		status === 400 ||
		status === 401 ||
		status === 403 ||
		status === 404 ||
		status === 422
	) {
		safeMessage = MESSAGE_CONFIG;
	} else if (
		status === 429 ||
		(status !== undefined && status >= 500 && status <= 599)
	) {
		safeMessage = MESSAGE_UNAVAILABLE;
	} else {
		safeMessage = MESSAGE_CONNECTIVITY;
	}

	const logEntry: Record<string, string | number> = { name };
	if (status !== undefined) {
		logEntry.status = status;
	}
	if (statusCode !== undefined) {
		logEntry.statusCode = statusCode;
	}
	if (code !== undefined) {
		logEntry.code = code.slice(0, 64);
	}
	console.error('[DecisionService]', logEntry);

	return safeMessage;
}

function validateChoice(
	answer: ValidatedChoice,
	allowedKeys: readonly string[],
): boolean {
	if (!allowedKeys.includes(answer.choice)) {
		return false;
	}

	const probabilityKeys = Object.keys(answer.probabilities);
	if (
		probabilityKeys.length !== allowedKeys.length ||
		!allowedKeys.every((key) =>
			Object.prototype.hasOwnProperty.call(answer.probabilities, key),
		)
	) {
		return false;
	}

	let sum = 0;
	let maxProbability = -Infinity;
	for (const key of allowedKeys) {
		const probability = answer.probabilities[key];
		if (
			typeof probability !== 'number' ||
			!Number.isFinite(probability) ||
			probability < 0 ||
			probability > 1
		) {
			return false;
		}
		sum += probability;
		if (probability > maxProbability) {
			maxProbability = probability;
		}
	}

	if (Math.abs(sum - 1) > PROBABILITY_SUM_TOLERANCE + FLOAT_EPSILON) {
		return false;
	}

	const chosenProbability = answer.probabilities[answer.choice];
	if (typeof chosenProbability !== 'number') {
		return false;
	}
	if (
		Math.abs(answer.confidence - chosenProbability) >
		CONFIDENCE_TOLERANCE + FLOAT_EPSILON
	) {
		return false;
	}
	if (chosenProbability + FLOAT_EPSILON < maxProbability) {
		return false;
	}

	return true;
}

function validateDecisionResponse(raw: unknown): ValidateResponseResult {
	try {
		const root = zDecisionResponse.safeParse(raw);
		if (!root.success) {
			return { ok: false, kind: 'malformed' };
		}

		const feedback = root.data.prompt_feedback;
		if (isRecord(feedback)) {
			const blockReason = safeGet(feedback, ['block_reason']);
			if (blockReason !== undefined && blockReason !== null) {
				return { ok: false, kind: 'blocked' };
			}
		}

		const answers = root.data.answers;
		if (!isRecord(answers) || Array.isArray(answers)) {
			return { ok: false, kind: 'malformed' };
		}
		const answerKeys = Object.keys(answers);
		if (
			answerKeys.length !== DECISION_QUESTION_KEYS.length ||
			!DECISION_QUESTION_KEYS.every((key) =>
				Object.prototype.hasOwnProperty.call(answers, key),
			)
		) {
			return { ok: false, kind: 'malformed' };
		}

		const intentParsed = zNoulAnswer.safeParse(answers.intent);
		if (!intentParsed.success) {
			return { ok: false, kind: 'malformed' };
		}
		const intent = intentParsed.data;
		if (
			Math.abs(
				intent.confidence - Math.max(intent.noul, 1 - intent.noul),
			) >
			CONFIDENCE_TOLERANCE + FLOAT_EPSILON
		) {
			return { ok: false, kind: 'malformed' };
		}

		const typeParsed = zTypeChoiceAnswer.safeParse(answers.tx_type);
		if (!typeParsed.success) {
			return { ok: false, kind: 'malformed' };
		}
		if (!validateChoice(typeParsed.data, TYPE_OPTION_KEYS)) {
			return { ok: false, kind: 'malformed' };
		}

		const categoryParsed = zCategoryChoiceAnswer.safeParse(answers.tx_category);
		if (!categoryParsed.success) {
			return { ok: false, kind: 'malformed' };
		}
		if (!validateChoice(categoryParsed.data, CATEGORY_OPTION_KEYS)) {
			return { ok: false, kind: 'malformed' };
		}

		const typeProbabilities = Object.fromEntries(
			TYPE_OPTION_KEYS.map((key) => [key, typeParsed.data.probabilities[key]]),
		) as Record<TypeOptionKey, number>;
		const categoryProbabilities = Object.fromEntries(
			CATEGORY_OPTION_KEYS.map((key) => [
				key,
				categoryParsed.data.probabilities[key],
			]),
		) as Record<CategoryOptionKey, number>;

		return {
			ok: true,
			evaluation: {
				intent: {
					noul: intent.noul,
					confidence: intent.confidence,
				},
				type: {
					choice: typeParsed.data.choice as TypeOptionKey,
					confidence: typeParsed.data.confidence,
					probabilities: typeProbabilities,
				},
				category: {
					choice: categoryParsed.data.choice as CategoryOptionKey,
					confidence: categoryParsed.data.confidence,
					probabilities: categoryProbabilities,
				},
			},
		};
	} catch {
		return { ok: false, kind: 'malformed' };
	}
}

export class DecisionService implements DecisionEvaluator {
	private static instance: DecisionService | null = null;

	constructor(private readonly options: DecisionServiceOptions = {}) {}

	public static getInstance(): DecisionService {
		if (!DecisionService.instance) {
			DecisionService.instance = new DecisionService();
		}
		return DecisionService.instance;
	}

	async evaluate(input: string): Promise<ErrorFirst<DecisionEvaluation>> {
		try {
			const model = this.options.model ?? appConfig.google_ai_studio.model;
			let client = this.options.client;

			if (!client) {
				const apiKey = this.options.apiKey ?? appConfig.google_ai_studio.apiKey;
				if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
					return [new Error(MESSAGE_MISSING_API_KEY), null];
				}
				if (!DECISION_MODEL_PATTERN.test(model)) {
					return [new Error(MESSAGE_INVALID_MODEL), null];
				}
				client = new GoogleGenAI({
					apiKey,
					apiVersion: appConfig.google_ai_studio.apiVersion,
				});
			} else if (!DECISION_MODEL_PATTERN.test(model)) {
				return [new Error(MESSAGE_INVALID_MODEL), null];
			}

			const timeoutMs =
				this.options.timeoutMs ?? appConfig.google_ai_studio.requestTimeoutMs;

			const params: Decisions.CreateDecisionRequest = {
				model,
				input,
				questions: DECISION_QUESTIONS,
			};

			let response: Decisions.CreateDecisionResponse;
			try {
				response = await client.decisions.create(params, {
					timeout_ms: timeoutMs,
					retries: { strategy: 'none' },
				});
			} catch (error) {
				const safeMessage = classifyProviderError(error);
				return [new Error(safeMessage), null];
			}

			const validated = validateDecisionResponse(response);
			if (!validated.ok) {
				return [
					new Error(
						validated.kind === 'blocked'
							? MESSAGE_BLOCKED_CONTENT
							: MESSAGE_MALFORMED,
					),
					null,
				];
			}

			return [null, validated.evaluation];
		} catch {
			return [new Error(MESSAGE_CONNECTIVITY), null];
		}
	}
}
