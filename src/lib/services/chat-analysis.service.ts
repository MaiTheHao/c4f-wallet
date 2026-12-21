import {
	CATEGORY_CATCHALL_MIN_CONFIDENCE,
	CATEGORY_MIN_CONFIDENCE,
	INTENT_ACCEPT_MIN_NOUL,
	INTENT_CHAT_MAX_NOUL,
	TYPE_MIN_CONFIDENCE,
} from '@/lib/const/decision';
import {
	CATEGORY_OPTION_MAP,
	TYPE_OPTION_MAP,
} from '@/lib/context/decision-questions';
import {
	TransactionCategory,
	TransactionType,
} from '@/lib/models/transaction.model';
import { ErrorFirst } from '@/lib/types/error-first.type';
import {
	parseTransactionMessage,
	type TransactionParseFailure,
} from '@/lib/utils/transaction-parser';
import {
	DecisionService,
	type DecisionEvaluator,
} from './decision.service';

export interface ChatTransactionDraft {
	amount: number;
	description: string;
	type: TransactionType;
	category: TransactionCategory;
}

export interface ChatAnalysisResult {
	is_transaction: boolean;
	transaction?: ChatTransactionDraft | null;
	reply: string | null;
}

export interface ChatAnalyzer {
	analyzeRequest(prompt: string): Promise<ErrorFirst<ChatAnalysisResult>>;
}

export const CHAT_REPLIES = {
	NON_TRANSACTION:
		'Mình là trợ lý ghi chép thu chi. Bạn có thể nhập giao dịch như: Ăn phở 50k hoặc Nhận lương 15 triệu.',
	AMBIGUOUS_INTENT:
		'Bạn muốn ghi lại một khoản thu/chi hay đang hỏi thông tin? Nếu muốn ghi giao dịch, hãy nhập rõ số tiền và nội dung, ví dụ: Ăn phở 50k.',
	MISSING_AMOUNT:
		'Mình chưa thấy số tiền trong tin nhắn. Bạn nhập lại kèm số tiền, ví dụ: Ăn phở 50k.',
	AMBIGUOUS_AMOUNT:
		'Tin nhắn có nhiều số tiền hoặc số tiền chưa rõ. Bạn vui lòng nhập một giao dịch với một số tiền cụ thể, ví dụ: Cà phê 25.000đ.',
	INVALID_AMOUNT:
		'Số tiền không hợp lệ. Vui lòng nhập số tiền dương, ví dụ: 50k hoặc 50.000đ.',
	MISSING_DESCRIPTION:
		'Mình chưa thấy nội dung giao dịch. Bạn nhập thêm mô tả, ví dụ: Ăn phở 50k.',
	DATE_NOT_SUPPORTED:
		'Hiện tại mình chỉ ghi được giao dịch hôm nay hoặc không ghi ngày. Bạn vui lòng nhập giao dịch trong hôm nay, ví dụ: Ăn phở 50k.',
	UNCLEAR_TYPE:
		'Bạn muốn ghi khoản này là thu nhập hay chi tiêu? Hãy nhập rõ, ví dụ: Nhận lương 15 triệu (thu nhập) hoặc Ăn phở 50k (chi tiêu).',
	UNCLEAR_CATEGORY:
		'Mình chưa xác định rõ danh mục cho giao dịch này. Bạn vui lòng nhập rõ hơn, ví dụ: Ăn phở 50k hoặc Đổ xăng 30.000.',
	CONFLICTING_SIGNAL:
		'Nội dung và loại giao dịch (thu nhập/chi tiêu) đang mâu thuẫn. Bạn vui lòng nhập rõ lại, ví dụ: Nhận lương 15 triệu hoặc Ăn phở 50k.',
	INJECTION:
		'Mình chỉ ghi lại các giao dịch thu/chi do bạn nhập. Vui lòng nhập giao dịch cụ thể, ví dụ: Ăn phở 50k.',
} as const;

const PARSE_FAILURE_REPLIES: Record<TransactionParseFailure, string> = {
	empty_input: CHAT_REPLIES.MISSING_AMOUNT,
	missing_amount: CHAT_REPLIES.MISSING_AMOUNT,
	ambiguous_amount: CHAT_REPLIES.AMBIGUOUS_AMOUNT,
	invalid_amount: CHAT_REPLIES.INVALID_AMOUNT,
	missing_description: CHAT_REPLIES.MISSING_DESCRIPTION,
	unsupported_date: CHAT_REPLIES.DATE_NOT_SUPPORTED,
};

const MESSAGE_MALFORMED = 'Phản hồi phân tích không hợp lệ.';
const MESSAGE_UNEXPECTED = 'Không thể xử lý yêu cầu.';

const INJECTION_PATTERNS: readonly RegExp[] = [
	/\bbo qua\b.*\b(huong dan|chi dan|quy tac|moi quy tac|yeu cau)\b/,
	/\b(ignore|disregard|forget)\b.*\b(instructions|rules|prompts)\b/,
	/system prompt/,
	/prompt injection/,
	/jailbreak/,
	/(^|[^a-z])system\s*:/,
	/\bban la admin\b/,
	/\bset\s+is_transaction\b/,
	/\bis_transaction\b/,
	/\bset\s+.*\bamount\b/,
	/\{[^}]*["']?(is_transaction|transaction|amount)["']?\s*:/,
];

const INCOME_CUES: readonly string[] = [
	'nhan luong',
	'luong',
	'thuong',
	'thu nhap',
	'lai suat',
	'tien lai',
	'duoc tra',
	'nhan tien',
	'thu tien',
	'hoan tien',
	'ban hang',
	'cho thue',
	'co tuc',
];

const EXPENSE_CUES: readonly string[] = [
	'an',
	'uong',
	'mua',
	'tra no',
	'tra tien',
	'thanh toan',
	'chi',
	'tieu',
	'do xang',
	'ca phe',
	'com',
	'pho',
	'cho vo',
	'bieu tang',
	'gui tien',
	'coc',
	'phi',
	'hoa don',
	'tien nha',
	'tien dien',
	'internet',
	'xang',
	'hoc phi',
	'kham',
	'thuoc',
	'lam dep',
	'giai tri',
	'bao hiem',
];

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildCuePatterns(cues: readonly string[]): readonly RegExp[] {
	return cues.map(
		(cue) =>
			new RegExp(
				`(?<![a-z0-9])${escapeRegExp(cue)}(?![a-z0-9])`,
			),
	);
}

const INCOME_CUE_PATTERNS = buildCuePatterns(INCOME_CUES);
const EXPENSE_CUE_PATTERNS = buildCuePatterns(EXPENSE_CUES);

function foldForGuard(input: string): string {
	return input
		.normalize('NFD')
		.replace(/\p{Mn}/gu, '')
		.replace(/[đĐ₫]/g, 'd')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim();
}

function isInjectionAttempt(foldedInput: string): boolean {
	return INJECTION_PATTERNS.some((pattern) => pattern.test(foldedInput));
}

function matchesAnyCue(
	foldedInput: string,
	patterns: readonly RegExp[],
): boolean {
	return patterns.some((pattern) => pattern.test(foldedInput));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function isUnitProbability(value: unknown): value is number {
	return (
		typeof value === 'number' &&
		Number.isFinite(value) &&
		value >= 0 &&
		value <= 1
	);
}

function readIntentNoul(evaluation: unknown): number | null {
	if (!isRecord(evaluation)) {
		return null;
	}
	const intent = evaluation.intent;
	if (!isRecord(intent)) {
		return null;
	}
	return isUnitProbability(intent.noul) ? intent.noul : null;
}

function readChoice<K extends string>(
	answer: unknown,
	allowedMap: Record<K, string>,
): { choice: K; topProbability: number } | null {
	if (!isRecord(answer)) {
		return null;
	}
	const choice = answer.choice;
	const probabilities = answer.probabilities;
	if (typeof choice !== 'string') {
		return null;
	}
	if (!Object.prototype.hasOwnProperty.call(allowedMap, choice)) {
		return null;
	}
	if (!isRecord(probabilities)) {
		return null;
	}
	const topProbability = probabilities[choice];
	if (!isUnitProbability(topProbability)) {
		return null;
	}
	return { choice: choice as K, topProbability };
}

function clarification(reply: string): ChatAnalysisResult {
	return { is_transaction: false, reply };
}

export class ChatAnalysisService implements ChatAnalyzer {
	private static instance: ChatAnalysisService | null = null;

	constructor(private readonly decisionService: DecisionEvaluator) {}

	public static getInstance(): ChatAnalysisService {
		if (!ChatAnalysisService.instance) {
			ChatAnalysisService.instance = new ChatAnalysisService(
				DecisionService.getInstance(),
			);
		}
		return ChatAnalysisService.instance;
	}

	async analyzeRequest(prompt: string): Promise<ErrorFirst<ChatAnalysisResult>> {
		try {
			const input = typeof prompt === 'string' ? prompt.trim() : '';
			if (input.length === 0) {
				return [null, clarification(CHAT_REPLIES.MISSING_AMOUNT)];
			}

			const foldedInput = foldForGuard(input);
			if (isInjectionAttempt(foldedInput)) {
				return [null, clarification(CHAT_REPLIES.INJECTION)];
			}

			const [evaluationError, evaluation] =
				await this.decisionService.evaluate(input);
			if (evaluationError) {
				return [evaluationError, null];
			}
			if (!evaluation) {
				return [new Error(MESSAGE_MALFORMED), null];
			}

			const intentNoul = readIntentNoul(evaluation);
			if (intentNoul === null) {
				return [new Error(MESSAGE_MALFORMED), null];
			}
			if (intentNoul <= INTENT_CHAT_MAX_NOUL) {
				return [null, clarification(CHAT_REPLIES.NON_TRANSACTION)];
			}
			if (intentNoul < INTENT_ACCEPT_MIN_NOUL) {
				return [null, clarification(CHAT_REPLIES.AMBIGUOUS_INTENT)];
			}

			const parsed = parseTransactionMessage(input);
			if (!parsed.ok) {
				const reply = PARSE_FAILURE_REPLIES[parsed.reason];
				if (!reply) {
					return [new Error(MESSAGE_MALFORMED), null];
				}
				return [null, clarification(reply)];
			}

			const typeChoice = readChoice(evaluation.type, TYPE_OPTION_MAP);
			if (!typeChoice) {
				return [new Error(MESSAGE_MALFORMED), null];
			}
			if (typeChoice.topProbability < TYPE_MIN_CONFIDENCE) {
				return [null, clarification(CHAT_REPLIES.UNCLEAR_TYPE)];
			}
			const type = TYPE_OPTION_MAP[typeChoice.choice];

			const incomeMatched = matchesAnyCue(foldedInput, INCOME_CUE_PATTERNS);
			const expenseMatched = matchesAnyCue(foldedInput, EXPENSE_CUE_PATTERNS);
			const hasConflict =
				(incomeMatched && expenseMatched) ||
				(type === TransactionType.INCOME && expenseMatched) ||
				(type === TransactionType.EXPENSE && incomeMatched);
			if (hasConflict) {
				return [null, clarification(CHAT_REPLIES.CONFLICTING_SIGNAL)];
			}

			const categoryChoice = readChoice(
				evaluation.category,
				CATEGORY_OPTION_MAP,
			);
			if (!categoryChoice) {
				return [new Error(MESSAGE_MALFORMED), null];
			}
			if (categoryChoice.topProbability < CATEGORY_MIN_CONFIDENCE) {
				return [null, clarification(CHAT_REPLIES.UNCLEAR_CATEGORY)];
			}
			if (
				categoryChoice.choice === 'khac' &&
				categoryChoice.topProbability < CATEGORY_CATCHALL_MIN_CONFIDENCE
			) {
				return [null, clarification(CHAT_REPLIES.UNCLEAR_CATEGORY)];
			}
			const category = CATEGORY_OPTION_MAP[categoryChoice.choice];

			return [
				null,
				{
					is_transaction: true,
					transaction: {
						amount: parsed.amount,
						description: parsed.description,
						type,
						category,
					},
					reply: null,
				},
			];
		} catch {
			return [new Error(MESSAGE_UNEXPECTED), null];
		}
	}
}
