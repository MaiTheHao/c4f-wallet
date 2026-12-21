import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CATEGORY_OPTION_KEYS,
	DECISION_QUESTION_KEYS,
	DECISION_QUESTIONS,
	TYPE_OPTION_KEYS,
	type CategoryOptionKey,
	type TypeOptionKey,
} from '@/lib/context/decision-questions';
import {
	CATEGORY_CATCHALL_MIN_CONFIDENCE,
	CATEGORY_MIN_CONFIDENCE,
	CONFIDENCE_TOLERANCE,
	INTENT_ACCEPT_MIN_NOUL,
	INTENT_CHAT_MAX_NOUL,
	PROBABILITY_SUM_TOLERANCE,
	TYPE_MIN_CONFIDENCE,
} from '@/lib/const/decision';
import type { Decisions } from '@google/genai';
import {
	DecisionService,
	type DecisionEvaluation,
} from '@/lib/services/decision.service';

const googleGenAIMocks = vi.hoisted(() => ({
	create: vi.fn(),
	constructorSpy: vi.fn(),
}));

vi.mock('@google/genai', () => {
	class GoogleGenAI {
		readonly decisions = { create: googleGenAIMocks.create };

		constructor(options: unknown) {
			googleGenAIMocks.constructorSpy(options);
		}
	}

	return { GoogleGenAI };
});

const MALFORMED_MESSAGE = 'Phản hồi phân tích không hợp lệ.';

type ChoiceAnswerFixture = {
	type: 'choice';
	choice: string;
	confidence: number;
	probabilities: Record<string, number>;
};

function noulAnswer(
	noul: number,
	confidence = Math.max(noul, 1 - noul),
): Decisions.NoulAnswer {
	return { type: 'noul', noul, confidence };
}

function typeChoice(
	choice: string,
	probabilities: Record<string, number>,
	confidence = probabilities[choice],
): ChoiceAnswerFixture {
	return { type: 'choice', choice, confidence, probabilities };
}

function makeCategoryProbabilities(
	entries: Partial<Record<CategoryOptionKey, number>>,
): Record<string, number> {
	const probabilities: Record<string, number> = {};
	for (const key of CATEGORY_OPTION_KEYS) {
		probabilities[key] = entries[key] ?? 0;
	}
	return probabilities;
}

function categoryChoice(
	choice: CategoryOptionKey,
	top: number,
	confidence = top,
	restEntries: Partial<Record<CategoryOptionKey, number>> = {},
): ChoiceAnswerFixture {
	const probabilities = makeCategoryProbabilities(restEntries);
	probabilities[choice] = top;
	return {
		type: 'choice',
		choice,
		confidence,
		probabilities,
	};
}

function validAnswers(overrides?: {
	intent?: unknown;
	tx_type?: unknown;
	tx_category?: unknown;
}) {
	return {
		intent: overrides?.intent ?? noulAnswer(0.95, 0.95),
		tx_type:
			overrides?.tx_type ??
			typeChoice('expense', { expense: 0.9, income: 0.1 }),
		tx_category:
			overrides?.tx_category ??
			categoryChoice('an_uong', 0.9, 0.9, { di_lai: 0.1 }),
	};
}

function validResponse(overrides?: {
	intent?: unknown;
	tx_type?: unknown;
	tx_category?: unknown;
	answers?: unknown;
	prompt_feedback?: unknown;
	usage?: unknown;
	extraTopLevel?: Record<string, unknown>;
}) {
	return {
		answers:
			Object.prototype.hasOwnProperty.call(overrides ?? {}, 'answers')
				? overrides?.answers
				: validAnswers({
						intent: overrides?.intent,
						tx_type: overrides?.tx_type,
						tx_category: overrides?.tx_category,
					}),
		prompt_feedback: overrides?.prompt_feedback,
		usage:
			overrides?.usage ??
			{ total_input_tokens: 42, total_output_tokens: 0, total_tokens: 42 },
		...(overrides?.extraTopLevel ?? {}),
	} as unknown as Decisions.CreateDecisionResponse;
}

function makeService(
	create: ReturnType<typeof vi.fn>,
	options: { apiKey?: string; model?: string; timeoutMs?: number } = {},
) {
	return new DecisionService({
		client: {
			decisions: {
				create: create as unknown as (
					params: Decisions.CreateDecisionRequest,
					options?: { timeout_ms?: number; retries?: { strategy: 'none' } },
				) => Promise<Decisions.CreateDecisionResponse>,
			},
		},
		...options,
	});
}

async function expectMalformed(
	response: unknown,
	options?: Parameters<typeof makeService>[1],
) {
	const create = vi.fn().mockResolvedValue(response);
	const service = makeService(create, options);
	const [error, evaluation] = await service.evaluate('Ăn phở 50k');
	expect(error).toBeInstanceOf(Error);
	expect(error?.message).toBe(MALFORMED_MESSAGE);
	expect(evaluation).toBeNull();
	expect(create).toHaveBeenCalledTimes(1);
}

async function expectSuccess(
	response: unknown,
	options?: Parameters<typeof makeService>[1],
): Promise<DecisionEvaluation> {
	const create = vi.fn().mockResolvedValue(response);
	const service = makeService(create, options);
	const [error, evaluation] = await service.evaluate('Ăn phở 50k');
	expect(error).toBeNull();
	expect(evaluation).not.toBeNull();
	expect(create).toHaveBeenCalledTimes(1);
	return evaluation as DecisionEvaluation;
}

beforeEach(() => {
	googleGenAIMocks.create.mockReset();
	googleGenAIMocks.constructorSpy.mockReset();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('DecisionService request shape and client configuration', () => {
	it('captures the exact request and options for two different messages', async () => {
		const create = vi.fn().mockResolvedValue(validResponse());
		const service = makeService(create);

		const first = await service.evaluate('Ăn phở 50k');
		const second = await service.evaluate('nhận lương 15 triệu');

		expect(first[0]).toBeNull();
		expect(second[0]).toBeNull();
		expect(create).toHaveBeenCalledTimes(2);

		const [firstParams, firstOptions] = create.mock.calls[0];
		const [secondParams, secondOptions] = create.mock.calls[1];

		expect(firstParams.model).toBe('gemini-decision-2');
		expect(secondParams.model).toBe('gemini-decision-2');
		expect(firstParams.input).toBe('Ăn phở 50k');
		expect(secondParams.input).toBe('nhận lương 15 triệu');
		expect(firstParams.questions).toEqual(DECISION_QUESTIONS);
		expect(secondParams.questions).toEqual(DECISION_QUESTIONS);

		for (const [params, callOptions] of [
			[firstParams, firstOptions],
			[secondParams, secondOptions],
		]) {
			expect(callOptions).toEqual({
				timeout_ms: 10000,
				retries: { strategy: 'none' },
			});
			expect(Object.keys(params.questions).sort()).toEqual(
				[...DECISION_QUESTION_KEYS].sort(),
			);
			for (const key of Object.keys(params.questions)) {
				expect(key).toMatch(/^[A-Za-z0-9_-]+$/);
			}
			expect(
				Object.values(params.questions as Record<string, { type: string }>).some(
					(question) => question.type === 'score',
				),
			).toBe(false);
		}

		const firstWithoutInput = { ...firstParams, input: '' };
		const secondWithoutInput = { ...secondParams, input: '' };
		expect(firstWithoutInput).toEqual(secondWithoutInput);
	});

	it('constructs the real SDK client with apiVersion v1beta and default model', async () => {
		googleGenAIMocks.create.mockResolvedValue(validResponse());
		const service = new DecisionService({ apiKey: 'test-api-key' });

		const [error, evaluation] = await service.evaluate('Ăn phở 50k');

		expect(error).toBeNull();
		expect(evaluation).not.toBeNull();
		expect(googleGenAIMocks.constructorSpy).toHaveBeenCalledWith({
			apiKey: 'test-api-key',
			apiVersion: 'v1beta',
		});
		expect(googleGenAIMocks.create).toHaveBeenCalledTimes(1);
		expect(googleGenAIMocks.create.mock.calls[0][0].model).toBe('gemini-decision-2');
	});

	it('uses injected client even when env/apiKey option is empty or absent', async () => {
		googleGenAIMocks.create.mockResolvedValue(validResponse());
		const create = vi.fn().mockResolvedValue(validResponse());
		const service = makeService(create, { apiKey: '' });

		const [error, evaluation] = await service.evaluate('Ăn phở 50k');

		expect(error).toBeNull();
		expect(evaluation).not.toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
		expect(googleGenAIMocks.constructorSpy).not.toHaveBeenCalled();
	});

	it('rejects an empty API key without constructing a client or calling the API', async () => {
		const create = vi.fn();
		const service = new DecisionService({ apiKey: '   ' });

		const [error, evaluation] = await service.evaluate('Ăn phở 50k');

		expect(error?.message).toBe('Chưa cấu hình khóa API cho dịch vụ phân tích.');
		expect(evaluation).toBeNull();
		expect(create).not.toHaveBeenCalled();
		expect(googleGenAIMocks.create).not.toHaveBeenCalled();
		expect(googleGenAIMocks.constructorSpy).not.toHaveBeenCalled();
	});

	it('rejects invalid models before constructing a client or calling the API', async () => {
		for (const model of ['', 'gemini-2.5-flash', 'gemini-decision-', 'gemini-decision-2x', 'gemini-decision-two']) {
			const create = vi.fn().mockResolvedValue(validResponse());
			const service = makeService(create, { apiKey: 'test-key', model });

			const [error, evaluation] = await service.evaluate('Ăn phở 50k');

			expect(error?.message).toBe(
				'Cấu hình mô hình phân tích không hợp lệ. Vui lòng đặt GOOGLE_AI_MODEL=gemini-decision-2.',
			);
			expect(evaluation).toBeNull();
			expect(create).not.toHaveBeenCalled();
			expect(googleGenAIMocks.constructorSpy).not.toHaveBeenCalled();
		}
	});

	it('passes explicit model and timeout overrides through', async () => {
		const create = vi.fn().mockResolvedValue(validResponse());
		const service = makeService(create, {
			model: 'gemini-decision-9',
			timeoutMs: 1234,
		});

		await service.evaluate('Ăn phở 50k');

		expect(create.mock.calls[0][0].model).toBe('gemini-decision-9');
		expect(create.mock.calls[0][1]).toEqual({
			timeout_ms: 1234,
			retries: { strategy: 'none' },
		});
	});

	it('getInstance returns a singleton', () => {
		expect(DecisionService.getInstance()).toBe(DecisionService.getInstance());
	});
});

describe('DecisionService response validation', () => {
	it('maps a valid response, ignores unknown top-level and answer fields, and computes zero output usage', async () => {
		const response = {
			answers: {
				intent: { type: 'noul', noul: 0.95, confidence: 0.95, extra: 'ignored' },
				tx_type: {
					type: 'choice',
					choice: 'income',
					confidence: 0.9,
					probabilities: { income: 0.9, expense: 0.1 },
					extra: 'ignored',
				},
				tx_category: {
					type: 'choice',
					choice: 'tien_luong',
					confidence: 0.9,
					probabilities: makeCategoryProbabilities({ tien_luong: 0.9, khac: 0.1 }),
					extra: 'ignored',
				},
			},
			usage: { total_input_tokens: 12, total_output_tokens: 0, total_tokens: 12 },
			text: 'generated text must be ignored',
			extraTopLevel: { foo: 'bar' },
		};
		const create = vi.fn().mockResolvedValue(response);
		const service = makeService(create);

		const [error, evaluation] = await service.evaluate('nhận lương 15 triệu');

		expect(error).toBeNull();
		expect(evaluation).toEqual({
			intent: { noul: 0.95, confidence: 0.95 },
			type: {
				choice: 'income',
				confidence: 0.9,
				probabilities: { expense: 0.1, income: 0.9 },
			},
			category: {
				choice: 'tien_luong',
				confidence: 0.9,
				probabilities: makeCategoryProbabilities({ tien_luong: 0.9, khac: 0.1 }),
			},
		});
		expect(JSON.stringify(evaluation)).not.toContain('generated text');
	});

	it('accepts noul values across the full [0, 1] range', async () => {
		const cases: Array<[number, number]> = [
			[0, 1],
			[0.004, 0.996],
			[0.997, 0.997],
			[1, 1],
		];
		for (const [noul, confidence] of cases) {
			const result = await expectSuccess(validResponse({ intent: noulAnswer(noul, confidence) }));
			expect(result.intent).toEqual({ noul, confidence });
		}
	});

	it('accepts noul boundary values and confidence diffs within 0.02', async () => {
		for (const noul of [INTENT_CHAT_MAX_NOUL, 0.201, 0.799, INTENT_ACCEPT_MIN_NOUL]) {
			const confidence = Math.max(noul, 1 - noul);
			const result = await expectSuccess(validResponse({ intent: noulAnswer(noul, confidence) }));
			expect(result.intent.noul).toBe(noul);
		}

		await expectSuccess(validResponse({ intent: noulAnswer(0.95, 0.93) }));
		await expectSuccess(validResponse({ intent: noulAnswer(0.95, 0.97) }));
	});

	it('rejects invalid noul values, confidence bounds, and confidence inconsistencies', async () => {
		for (const intent of [
			{ type: 'noul', noul: -0.01, confidence: 1 },
			{ type: 'noul', noul: 1.01, confidence: 1.01 },
			{ type: 'noul', noul: Number.NaN, confidence: 1 },
			{ type: 'noul', noul: Number.POSITIVE_INFINITY, confidence: 1 },
			{ type: 'noul', noul: '0.9', confidence: 0.9 },
			{ type: 'noul', noul: null, confidence: 0.9 },
			{ type: 'noul', noul: 0.95, confidence: 0.92 },
			{ type: 'noul', noul: 0.95, confidence: 0.3 },
			{ type: 'noul', noul: 0.95, confidence: -0.01 },
			{ type: 'noul', noul: 0.95, confidence: 1.01 },
		]) {
			await expectMalformed(validResponse({ intent }));
		}
	});

	it('accepts choice boundary probabilities and tolerances, rejecting out-of-tolerance sums', async () => {
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.8, income: 0.2 }),
			}),
		);
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.79, income: 0.21 }),
			}),
		);
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.5, income: 0.5 }),
			}),
		);
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.8, income: 0.2 }, 0.78),
			}),
		);
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.8, income: 0.18 }, 0.8),
			}),
		);
		await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.8, income: 0.22 }, 0.8),
			}),
		);

		for (const txType of [
			typeChoice('expense', { expense: 0.8, income: 0.2 }, 0.75),
			typeChoice('expense', { expense: 0.8, income: 0.17 }, 0.8),
			typeChoice('expense', { expense: 0.8, income: 0.23 }, 0.8),
			typeChoice('expense', { expense: 0.4, income: 0.2 }, 0.4),
			typeChoice('expense', { expense: 0.7, income: 0.7 }, 0.7),
		]) {
			await expectMalformed(validResponse({ tx_type: txType }));
		}
		expect(CONFIDENCE_TOLERANCE).toBe(0.02);
		expect(PROBABILITY_SUM_TOLERANCE).toBe(0.02);
	});

	it('rejects malformed choice answers (missing/extra/non-numeric/non-argmax/empty)', async () => {
		const base = makeCategoryProbabilities({ an_uong: 0.9, di_lai: 0.1 });
		const badTypeAnswers: unknown[] = [
			typeChoice('expense', { expense: 0.9 }),
			typeChoice('expense', { expense: 0.9, income: 0.1, other: 0 }),
			typeChoice('expense', { expense: -0.1, income: 1.1 }),
			typeChoice('expense', { expense: Number.NaN, income: 1 }),
			typeChoice('expense', { expense: Number.POSITIVE_INFINITY, income: 0 }),
			typeChoice(
				'expense',
				{ expense: '0.9', income: 0.1 } as unknown as Record<string, number>,
			),
			typeChoice('expense', { expense: 0.2, income: 0.8 }, 0.8),
			typeChoice('expense', {}, 0.5),
			typeChoice('other', { expense: 0.5, income: 0.5 }),
			typeChoice('expense', { expense: 0.9, income: 0.1 }, 0.85),
			{ type: 'choice', choice: 'expense', confidence: 0.9 },
			{ type: 'choice', choice: 'expense', confidence: 0.9, probabilities: base },
			{ type: 'noul', noul: 0.9, confidence: 0.9 },
		];
		for (const txType of badTypeAnswers) {
			await expectMalformed(validResponse({ tx_type: txType }));
		}

		const badCategoryAnswers: unknown[] = [];
		// Missing one category key from probabilities map.
		const missingCategoryKey = makeCategoryProbabilities({ an_uong: 0.9, di_lai: 0.1 });
		delete missingCategoryKey.khac;
		badCategoryAnswers.push(typeChoice('an_uong', missingCategoryKey));
		// Extra unknown probability key.
		badCategoryAnswers.push(
			typeChoice('an_uong', {
				...makeCategoryProbabilities({ an_uong: 0.9, di_lai: 0.1 }),
				unknown_option: 0,
			}),
		);
		// Chosen not argmax.
		badCategoryAnswers.push(
			categoryChoice('an_uong', 0.20, 0.20, { di_lai: 0.80 }),
		);
		badCategoryAnswers.push(
			typeChoice('unknown_option', {
				...makeCategoryProbabilities({ an_uong: 0.9, di_lai: 0.1 }),
				unknown_option: 0.9,
			}),
		);
		for (const txCategory of badCategoryAnswers) {
			await expectMalformed(validResponse({ tx_category: txCategory }));
		}
	});

	it('accepts every category key and every type key', async () => {
		for (const optionKey of TYPE_OPTION_KEYS) {
			const probabilities =
				optionKey === 'expense'
					? { expense: 0.8, income: 0.2 }
					: { expense: 0.2, income: 0.8 };
			const result = await expectSuccess(
				validResponse({
					tx_type: typeChoice(optionKey, probabilities),
				}),
			);
			expect(result.type.choice).toBe(optionKey);
		}

		for (const categoryKey of CATEGORY_OPTION_KEYS) {
			const restKey = categoryKey === 'an_uong' ? 'di_lai' : 'an_uong';
			const result = await expectSuccess(
				validResponse({
					tx_category: categoryChoice(categoryKey, 0.9, 0.9, {
						[restKey]: 0.1,
					}),
				}),
			);
			expect(result.category.choice).toBe(categoryKey);
		}
	});

	it('maps probabilities by key independent of insertion order', async () => {
		const forward = makeCategoryProbabilities({ an_uong: 0.7, di_lai: 0.2, khac: 0.1 });
		const reversed = Object.fromEntries(Object.entries(forward).reverse());

		const resultForward = await expectSuccess(
			validResponse({ tx_category: typeChoice('an_uong', forward, 0.7) }),
		);
		const resultReversed = await expectSuccess(
			validResponse({ tx_category: typeChoice('an_uong', reversed, 0.7) }),
		);

		expect(resultForward.category.probabilities).toEqual(forward);
		expect(resultReversed.category.probabilities).toEqual(forward);
		expect(resultReversed.category.choice).toBe('an_uong');
	});

	it('accepts category boundary fixtures structurally', async () => {
		const fixtures: Array<Record<string, number>> = [
			makeCategoryProbabilities({ an_uong: 0.7, di_lai: 0.2, khac: 0.1 }),
			makeCategoryProbabilities({ an_uong: 0.699, di_lai: 0.301 }),
			makeCategoryProbabilities({ an_uong: 0.4, di_lai: 0.35, khac: 0.25 }),
			makeCategoryProbabilities({ khac: 0.85, di_lai: 0.15 }),
			makeCategoryProbabilities({ khac: 0.849, di_lai: 0.151 }),
			makeCategoryProbabilities({ khac: 0.851, di_lai: 0.149 }),
			makeCategoryProbabilities({ khac: 0.7, di_lai: 0.3 }),
		];
		for (const probabilities of fixtures) {
			const choice = (Object.entries(probabilities).sort(
				(a, b) => b[1] - a[1],
			)[0][0] as CategoryOptionKey);
			const result = await expectSuccess(
				validResponse({
					tx_category: typeChoice(choice, probabilities, probabilities[choice]),
				}),
			);
			expect(result.category.choice).toBe(choice);
		}
		expect(CATEGORY_MIN_CONFIDENCE).toBe(0.7);
		expect(CATEGORY_CATCHALL_MIN_CONFIDENCE).toBe(0.85);
		expect(TYPE_MIN_CONFIDENCE).toBe(0.8);
	});

	it('accepts exact probability ties when choice is one of the argmax options', async () => {
		const result = await expectSuccess(
			validResponse({
				tx_type: typeChoice('expense', { expense: 0.5, income: 0.5 }, 0.5),
			}),
		);
		expect(result.type.choice).toBe('expense');
	});

	it('rejects missing, empty, extra, or wrong answer keys/types', async () => {
		await expectMalformed(validResponse({ answers: undefined }));
		await expectMalformed(validResponse({ answers: null }));
		await expectMalformed(validResponse({ answers: [] }));
		await expectMalformed(validResponse({ answers: {} }));
		await expectMalformed(validResponse({ answers: 'answers' }));

		const missingIntent = validAnswers();
		delete (missingIntent as Record<string, unknown>).intent;
		await expectMalformed(validResponse({ answers: missingIntent }));

		await expectMalformed(
			validResponse({
				answers: {
					...validAnswers(),
					extra_answer: noulAnswer(0.9, 0.9),
				},
			}),
		);

		await expectMalformed(validResponse({ tx_type: { type: 'noul', noul: 0.9, confidence: 0.9 } }));
		await expectMalformed(validResponse({ tx_category: { type: 'noul', noul: 0.9, confidence: 0.9 } }));
		await expectMalformed(validResponse({ intent: { type: 'choice', choice: 'expense', confidence: 0.9, probabilities: { expense: 0.9, income: 0.1 } } }));

		for (const raw of [null, undefined, 'response', 42, true, []]) {
			await expectMalformed(raw);
		}
	});

	it('treats 2xx prompt_feedback.block_reason as a content block', async () => {
		for (const blockReason of [
			'safety',
			'prohibited_content',
			'blocklist',
			'image_safety',
			'other',
		]) {
			const create = vi.fn().mockResolvedValue(
				validResponse({
					answers: {},
					prompt_feedback: { block_reason: blockReason, block_reason_message: 'blocked' },
				}),
			);
			const service = makeService(create);
			const [error, evaluation] = await service.evaluate('blocked input');
			expect(error?.message).toBe('Yêu cầu bị từ chối bởi bộ lọc nội dung.');
			expect(evaluation).toBeNull();
		}

		const create = vi.fn().mockResolvedValue(
			validResponse({
				prompt_feedback: { block_reason: 'safety' },
			}),
		);
		const [error] = await makeService(create).evaluate('blocked input');
		expect(error?.message).toBe('Yêu cầu bị từ chối bởi bộ lọc nội dung.');
	});
});

describe('DecisionService provider error handling', () => {
	const SAFETY_MESSAGE = 'Yêu cầu bị từ chối bởi bộ lọc an toàn.';
	const CONFIG_MESSAGE =
		'Dịch vụ phân tích chưa được cấu hình đúng. Vui lòng kiểm tra GOOGLE_AI_STUDIO_API_KEY và GOOGLE_AI_MODEL.';
	const UNAVAILABLE_MESSAGE =
		'Dịch vụ phân tích đang tạm thời không khả dụng. Vui lòng thử lại.';
	const TIMEOUT_MESSAGE = 'Dịch vụ phân tích phản hồi quá lâu. Vui lòng thử lại.';
	const CONNECTIVITY_MESSAGE = 'Không thể kết nối dịch vụ phân tích. Vui lòng thử lại.';

	async function expectProviderError(
		rejection: unknown,
		expectedMessage: string,
	) {
		const create = vi.fn().mockRejectedValue(rejection);
		const service = makeService(create);
		const [error, evaluation] = await service.evaluate('Ăn phở 50k');
		expect(error?.message).toBe(expectedMessage);
		expect(evaluation).toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
	}

	it('handles wrapped SDK API errors with safety code in error/body/JSON message', async () => {
		await expectProviderError(
			{
				name: 'BadRequestError',
				status: 400,
				statusCode: 400,
				error: { code: 'safety', message: 'raw' },
				body: '{"error":{"code":"safety"}}',
				message: 'request failed',
			},
			SAFETY_MESSAGE,
		);
		await expectProviderError(
			{
				name: 'BadRequestError',
				statusCode: 400,
				body: JSON.stringify({ error: { code: 'prohibited_content' } }),
			},
			SAFETY_MESSAGE,
		);
		for (const code of ['safety', 'prohibited_content', 'blocklist', 'image_safety', 'content_blocked']) {
			await expectProviderError(
				{ name: 'APIError', status: 400, error: { code } },
				SAFETY_MESSAGE,
			);
		}
		await expectProviderError(
			{ name: 'BadRequestError', status: 400, error: { code: 'INVALID_ARGUMENT' } },
			CONFIG_MESSAGE,
		);
		await expectProviderError(
			{ name: 'BadRequestError', status: 400, message: 'Bad request invalid' },
			CONFIG_MESSAGE,
		);
		await expectProviderError(
			{ name: 'APIError', status: 400, message: 'safety violation' },
			SAFETY_MESSAGE,
		);
	});

	it('maps 401/403/404/422 to configuration errors and 429/5xx/504 to unavailable', async () => {
		for (const status of [401, 403, 404, 422]) {
			await expectProviderError(
				{ name: 'APIError', status, statusCode: status, message: 'nope' },
				CONFIG_MESSAGE,
			);
		}
		for (const status of [429, 500, 502, 503, 504, 599]) {
			await expectProviderError(
				{ name: 'APIError', status, statusCode: status, message: 'server' },
				UNAVAILABLE_MESSAGE,
			);
		}
		await expectProviderError(
			{ name: 'APIError', status: 504, error: { code: 'DEADLINE_EXCEEDED' } },
			UNAVAILABLE_MESSAGE,
		);
	});

	it('maps timeout/abort names and messages to a timeout error', async () => {
		for (const name of [
			'APIConnectionTimeoutError',
			'RequestTimeoutError',
			'APIUserAbortError',
			'RequestAbortedError',
		]) {
			await expectProviderError({ name, message: 'anything' }, TIMEOUT_MESSAGE);
		}
		await expectProviderError(
			{ name: 'Error', message: 'Request timed out while contacting provider' },
			TIMEOUT_MESSAGE,
		);
		await expectProviderError(
			{ name: 'Error', message: 'The operation was aborted' },
			TIMEOUT_MESSAGE,
		);
		await expectProviderError(
			{ name: 'Error', message: 'request TIMEOUT' },
			TIMEOUT_MESSAGE,
		);
	});

	it('maps unknown statuses, network failures, and non-Error throws safely', async () => {
		await expectProviderError(
			{ name: 'Error', message: 'socket ECONNRESET' },
			CONNECTIVITY_MESSAGE,
		);
		await expectProviderError(
			{ name: 'Error', status: 418 },
			CONNECTIVITY_MESSAGE,
		);
		for (const value of ['boom', 123, null, undefined, { unknown: true }]) {
			await expectProviderError(value, CONNECTIVITY_MESSAGE);
		}
	});

	it('calls the SDK exactly once and settles at the timeout bound with no retry', async () => {
		vi.useFakeTimers();
		const create = vi.fn().mockImplementation(
			(_params: unknown, options: { timeout_ms?: number }) =>
				new Promise((_resolve, reject) => {
					setTimeout(() => {
						const error = new Error('Request timed out');
						error.name = 'APIConnectionTimeoutError';
						reject(error);
					}, options.timeout_ms);
				}),
		);
		const service = makeService(create);

		const pending = service.evaluate('Ăn phở 50k');
		await vi.advanceTimersByTimeAsync(10000);
		const [error, evaluation] = await pending;

		expect(error?.message).toBe(TIMEOUT_MESSAGE);
		expect(evaluation).toBeNull();
		expect(create).toHaveBeenCalledTimes(1);
		expect(create.mock.calls[0][1]).toEqual({
			timeout_ms: 10000,
			retries: { strategy: 'none' },
		});
	});

	it('never leaks sentinel secrets or raw provider payloads into errors or logs', async () => {
		const sentinel = 'SECRET_TEST_KEY_123';
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

		await expectProviderError(
			{
				name: 'BadRequestError',
				status: 400,
				statusCode: 400,
				error: { code: 'safety', message: `hidden ${sentinel}` },
				body: JSON.stringify({
					error: { code: 'safety', message: `body ${sentinel}` },
				}),
				message: `message ${sentinel}`,
				stack: `stack ${sentinel}`,
				rawResponse: { text: sentinel },
			},
			SAFETY_MESSAGE,
		);

		const allLogged = JSON.stringify([
			...errorSpy.mock.calls,
			...logSpy.mock.calls,
			...warnSpy.mock.calls,
		]);
		expect(allLogged).not.toContain(sentinel);
		expect(logSpy).not.toHaveBeenCalled();
		expect(warnSpy).not.toHaveBeenCalled();
		expect(errorSpy).toHaveBeenCalledTimes(1);
		const [, loggedFields] = errorSpy.mock.calls[0];
		expect(Object.keys(loggedFields as Record<string, unknown>).sort()).toEqual([
			'code',
			'name',
			'status',
			'statusCode',
		]);
		expect(loggedFields).toEqual({
			name: 'BadRequestError',
			status: 400,
			statusCode: 400,
			code: 'safety',
		});
	});

	it('bounds logged code length to 64 characters', async () => {
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const longCode = 'x'.repeat(100);

		await expectProviderError(
			{ name: 'APIError', status: 500, error: { code: longCode } },
			UNAVAILABLE_MESSAGE,
		);

		const [, loggedFields] = errorSpy.mock.calls[0];
		expect((loggedFields as { code: string }).code).toHaveLength(64);
		expect(JSON.stringify(loggedFields)).not.toContain('message');
	});
});
