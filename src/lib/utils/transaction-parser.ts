import {
	AMOUNT_MAX,
	AMOUNT_MIN,
	DESCRIPTION_MAX_LENGTH,
} from '@/lib/const/decision';

export type TransactionParseFailure =
	| 'empty_input'
	| 'missing_amount'
	| 'ambiguous_amount'
	| 'invalid_amount'
	| 'missing_description'
	| 'unsupported_date';

export type TransactionParseResult =
	| { ok: true; amount: number; description: string }
	| { ok: false; reason: TransactionParseFailure };

export interface TransactionParseOptions {
	now?: Date;
}

interface FoldedText {
	folded: string;
	origStart: number[];
	origEnd: number[];
}

interface FoldUnit {
	origStart: number;
	origEnd: number;
	foldedStart: number;
	foldedEnd: number;
}

interface Span {
	start: number;
	end: number;
}

interface AmountCandidate {
	amount: number;
	foldedStart: number;
	foldedEnd: number;
}

interface ParsedNumber {
	malformed: boolean;
	numerator: bigint;
	denominator: bigint;
	twoGroupThousand: boolean;
}

interface DateCandidate {
	start: number;
	end: number;
	allowed: boolean;
	extendPrecedingNgay: boolean;
}

const COMBINING_MARK_REGEX = /\p{Mn}/u;
const UNIT_REGEX =
	/^\s*(nghin|ngan|trieu|vnd|dong|ty|ti|tr|k|d)(?![a-z0-9])/;
const TRIM_PUNCTUATION_REGEX_LEADING = /^[\s,.;:!?()\-–—/]+/;
const TRIM_PUNCTUATION_REGEX_TRAILING = /[\s,.;:!?()\-–—/]+$/;

function isCombiningMark(character: string): boolean {
	return COMBINING_MARK_REGEX.test(character);
}

function foldBase(character: string): string {
	if (character === 'đ' || character === 'Đ' || character === '₫') {
		return 'd';
	}
	return character
		.toLowerCase()
		.normalize('NFD')
		.replace(/\p{Mn}/gu, '');
}

function foldWithSpans(raw: string): FoldedText {
	const foldedUnits: string[] = [];
	const units: FoldUnit[] = [];
	let pendingStart: number | null = null;
	let offset = 0;

	for (const codePoint of raw) {
		const cpStart = offset;
		const cpEnd = offset + codePoint.length;
		offset = cpEnd;

		const normalized = codePoint.normalize('NFD');
		for (const ncp of normalized) {
			if (isCombiningMark(ncp)) {
				if (units.length > 0) {
					units[units.length - 1].origEnd = cpEnd;
				} else if (pendingStart === null) {
					pendingStart = cpStart;
				}
				continue;
			}

			const folded = foldBase(ncp);
			if (folded.length === 0) {
				continue;
			}

			const foldedStart = foldedUnits.length;
			for (let i = 0; i < folded.length; i += 1) {
				foldedUnits.push(folded.charAt(i));
			}
			const foldedEnd = foldedUnits.length;
			units.push({
				origStart: pendingStart ?? cpStart,
				origEnd: cpEnd,
				foldedStart,
				foldedEnd,
			});
			pendingStart = null;
		}
	}

	const folded = foldedUnits.join('');
	const origStart = new Array<number>(foldedUnits.length);
	const origEnd = new Array<number>(foldedUnits.length);
	for (const unit of units) {
		for (let i = unit.foldedStart; i < unit.foldedEnd; i += 1) {
			origStart[i] = unit.origStart;
			origEnd[i] = unit.origEnd;
		}
	}

	return { folded, origStart, origEnd };
}

function overlapsMasked(
	masked: boolean[],
	start: number,
	end: number,
): boolean {
	for (let i = start; i < end; i += 1) {
		if (masked[i]) {
			return true;
		}
	}
	return false;
}

function markMasked(masked: boolean[], span: Span): void {
	const start = Math.max(0, span.start);
	const end = Math.min(masked.length, span.end);
	for (let i = start; i < end; i += 1) {
		masked[i] = true;
	}
}

function hasRelativeNonTodayDate(folded: string): boolean {
	const patterns: RegExp[] = [
		/(?<![a-z0-9])hom\s+qua(?![a-z0-9])/,
		/(?<![a-z0-9])hom\s+kia(?![a-z0-9])/,
		/(?<![a-z0-9])mai(?![a-z0-9])/,
		/(?<![a-z0-9])ngay\s+mot(?![a-z0-9])/,
		/(?<![a-z0-9])tuan\s+(?:truoc|sau)(?![a-z0-9])/,
		/(?<![a-z0-9])thang\s+(?:truoc|sau)(?![a-z0-9])/,
		/(?<![a-z0-9])nam\s+(?:ngoai|sau)(?![a-z0-9])/,
		/(?<![a-z0-9])truoc\s+day(?![a-z0-9])/,
		/(?<![a-z0-9])\d+\s+(?:ngay|tuan|thang|nam)\s+(?:truoc\s+day|truoc|sau)(?![a-z0-9])/,
	];
	return patterns.some((pattern) => pattern.test(folded));
}

function daysInMonth(year: number, month: number): number {
	if (month === 2) {
		const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
		return isLeap ? 29 : 28;
	}
	if (month === 4 || month === 6 || month === 9 || month === 11) {
		return 30;
	}
	if (month >= 1 && month <= 12) {
		return 31;
	}
	return 0;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
	return (
		Number.isInteger(year) &&
		Number.isInteger(month) &&
		Number.isInteger(day) &&
		year > 0 &&
		month >= 1 &&
		month <= 12 &&
		day >= 1 &&
		day <= daysInMonth(year, month)
	);
}

function resolveYear(raw: string): number | null {
	if (!/^\d+$/.test(raw)) {
		return null;
	}
	if (raw.length === 2) {
		const value = Number(raw);
		return value <= 69 ? 2000 + value : 1900 + value;
	}
	if (raw.length === 4) {
		return Number(raw);
	}
	return null;
}

function collectDateCandidates(
	folded: string,
	todayYear: number,
	todayMonth: number,
	todayDay: number,
): DateCandidate[] {
	const candidates: DateCandidate[] = [];
	const isToday = (year: number, month: number, day: number): boolean =>
		isValidCalendarDate(year, month, day) &&
		year === todayYear &&
		month === todayMonth &&
		day === todayDay;

	let match: RegExpExecArray | null;

	// Numeric slash dates: d/m, d/m/y, y/m/d (also date-like 12/2026 etc).
	const slashRegex =
		/(?<![a-z0-9/])(\d{1,4})\/(\d{1,4})(?:\/(\d{1,4}))?(?![a-z0-9/])/g;
	while ((match = slashRegex.exec(folded)) !== null) {
		const p1 = match[1];
		const p2 = match[2];
		const p3 = match[3];
		let allowed = false;

		if (p3 === undefined) {
			if (p1.length <= 2 && p2.length <= 2) {
				allowed = isToday(todayYear, Number(p2), Number(p1));
			}
		} else if (
			p1.length <= 2 &&
			p2.length <= 2 &&
			(p3.length === 2 || p3.length === 4)
		) {
			const year = resolveYear(p3);
			allowed =
				year !== null && isToday(year, Number(p2), Number(p1));
		} else if (p1.length === 4 && p2.length <= 2 && p3.length <= 2) {
			allowed = isToday(Number(p1), Number(p2), Number(p3));
		}

		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed,
			extendPrecedingNgay: true,
		});
	}

	// Numeric hyphen dates: d-m-y.
	const hyphenRegex =
		/(?<![a-z0-9-])(\d{1,2})-(\d{1,2})-(\d{2,4})(?![a-z0-9-])/g;
	while ((match = hyphenRegex.exec(folded)) !== null) {
		const yearRaw = match[3];
		let allowed = false;
		if (yearRaw.length === 2 || yearRaw.length === 4) {
			const year = resolveYear(yearRaw);
			allowed =
				year !== null &&
				isToday(year, Number(match[2]), Number(match[1]));
		}
		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed,
			extendPrecedingNgay: true,
		});
	}

	// Non-allowed y-m-d hyphen shape is still date-like, never an amount.
	const hyphenYmdRegex =
		/(?<![a-z0-9-])\d{4}-\d{1,2}-\d{1,2}(?![a-z0-9-])/g;
	while ((match = hyphenYmdRegex.exec(folded)) !== null) {
		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed: false,
			extendPrecedingNgay: true,
		});
	}

	// Prose: ngay d thang m [nam y].
	const proseNgayRegex =
		/(?<![a-z0-9])ngay\s+(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+nam\s+(\d{1,4}))?(?![a-z0-9])/g;
	while ((match = proseNgayRegex.exec(folded)) !== null) {
		const yearRaw = match[3];
		let year: number | null = todayYear;
		if (yearRaw !== undefined) {
			year = resolveYear(yearRaw);
		}
		const allowed =
			year !== null &&
			isToday(year, Number(match[2]), Number(match[1]));
		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed,
			extendPrecedingNgay: false,
		});
	}

	// Prose: thang m nam y (current month + year only).
	const proseThangRegex =
		/(?<![a-z0-9])thang\s+(\d{1,2})\s+nam\s+(\d{1,4})(?![a-z0-9])/g;
	while ((match = proseThangRegex.exec(folded)) !== null) {
		const year = resolveYear(match[2]);
		const month = Number(match[1]);
		const allowed =
			year !== null &&
			month >= 1 &&
			month <= 12 &&
			month === todayMonth &&
			year === todayYear;
		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed,
			extendPrecedingNgay: false,
		});
	}

	// Prose: nam yyyy (current year only).
	const proseNamRegex =
		/(?<![a-z0-9])nam\s+(\d{4})(?![a-z0-9])/g;
	while ((match = proseNamRegex.exec(folded)) !== null) {
		const year = Number(match[1]);
		const allowed = year > 0 && year === todayYear;
		candidates.push({
			start: match.index,
			end: match.index + match[0].length,
			allowed,
			extendPrecedingNgay: false,
		});
	}

	candidates.sort(
		(a, b) => a.start - b.start || b.end - b.start - (a.end - a.start),
	);

	const selected: DateCandidate[] = [];
	let lastEnd = -1;
	for (const candidate of candidates) {
		if (candidate.start < lastEnd) {
			continue;
		}
		selected.push(candidate);
		lastEnd = candidate.end;
	}

	return selected;
}

function collectAllowedDateTimeSpans(
	folded: string,
): Span[] {
	const spans: Span[] = [];
	let match: RegExpExecArray | null;

	const wordPatterns: RegExp[] = [
		/(?<![a-z0-9])hom\s+nay(?![a-z0-9])/g,
		/(?<![a-z0-9])(?:sang|trua|chieu|toi|dem)\s+nay(?![a-z0-9])/g,
	];
	for (const pattern of wordPatterns) {
		while ((match = pattern.exec(folded)) !== null) {
			spans.push({
				start: match.index,
				end: match.index + match[0].length,
			});
		}
	}

	const timePatterns: RegExp[] = [
		/(?<![a-z0-9])\d{1,2}\s*(?:h|gio)(?:\s*\d{1,2})?(?![a-z0-9])/g,
		/(?<![a-z0-9])\d{1,2}:\d{2}(?![a-z0-9])/g,
	];
	for (const pattern of timePatterns) {
		while ((match = pattern.exec(folded)) !== null) {
			let start = match.index;
			const prefix = folded.slice(0, start);
			const lucMatch = /(?<![a-z0-9])luc\s+$/.exec(prefix);
			if (lucMatch) {
				start -= lucMatch[0].length;
			}
			spans.push({
				start,
				end: match.index + match[0].length,
			});
		}
	}

	return spans;
}

function collectPhoneSpans(folded: string): Span[] {
	const spans: Span[] = [];
	const patterns: RegExp[] = [
		/(?<![a-z0-9])0\d{9,10}(?![a-z0-9])/g,
		/(?<![a-z0-9])\+84\s*\d{9,10}(?![a-z0-9])/g,
	];
	for (const pattern of patterns) {
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(folded)) !== null) {
			spans.push({
				start: match.index,
				end: match.index + match[0].length,
			});
		}
	}
	return spans;
}

function pow10(exponent: number): bigint {
	let result = BigInt(1);
	for (let i = 0; i < exponent; i += 1) {
		result *= BigInt(10);
	}
	return result;
}

function digitsToBigInt(digits: string): bigint {
	const normalized = digits.replace(/^0+(?=\d)/, '');
	return BigInt(normalized);
}

function malformedNumber(): ParsedNumber {
	return {
		malformed: true,
		numerator: BigInt(0),
		denominator: BigInt(1),
		twoGroupThousand: false,
	};
}

function parseNumberToken(token: string): ParsedNumber {
	const groups = token.split(/[.,]/);

	if (groups.length === 1) {
		return {
			malformed: false,
			numerator: digitsToBigInt(groups[0]),
			denominator: BigInt(1),
			twoGroupThousand: false,
		};
	}

	if (groups.length === 2) {
		const first = groups[0];
		const second = groups[1];
		if (first.length < 1 || first.length > 3) {
			return malformedNumber();
		}
		if (second.length === 3) {
			return {
				malformed: false,
				numerator: digitsToBigInt(first + second),
				denominator: BigInt(1),
				twoGroupThousand: true,
			};
		}
		if (second.length === 1 || second.length === 2) {
			return {
				malformed: false,
				numerator: digitsToBigInt(first + second),
				denominator: pow10(second.length),
				twoGroupThousand: false,
			};
		}
		return malformedNumber();
	}

	const first = groups[0];
	if (first.length < 1 || first.length > 3) {
		return malformedNumber();
	}
	for (let i = 1; i < groups.length - 1; i += 1) {
		if (groups[i].length !== 3) {
			return malformedNumber();
		}
	}
	const last = groups[groups.length - 1];
	if (last.length !== 1 && last.length !== 2 && last.length !== 3) {
		return malformedNumber();
	}
	return {
		malformed: false,
		numerator: digitsToBigInt(groups.join('')),
		denominator: last.length === 3 ? BigInt(1) : pow10(last.length),
		twoGroupThousand: false,
	};
}

function getUnitMultiplier(unit: string): bigint {
	switch (unit) {
		case 'nghin':
		case 'ngan':
		case 'k':
			return BigInt(1000);
		case 'tr':
		case 'trieu':
			return BigInt(1000000);
		case 'ty':
		case 'ti':
			return BigInt(1000000000);
		default:
			return BigInt(1);
	}
}

function isAsciiDigit(character: string): boolean {
	return character >= '0' && character <= '9';
}

export function parseTransactionMessage(
	rawInput: string,
	options?: TransactionParseOptions,
): TransactionParseResult {
	if (typeof rawInput !== 'string' || rawInput.trim().length === 0) {
		return { ok: false, reason: 'empty_input' };
	}

	const now = options?.now ?? new Date();
	const todayYear = now.getFullYear();
	const todayMonth = now.getMonth() + 1;
	const todayDay = now.getDate();

	const { folded, origStart, origEnd } = foldWithSpans(rawInput);

	if (hasRelativeNonTodayDate(folded)) {
		return { ok: false, reason: 'unsupported_date' };
	}

	const selectedDateCandidates = collectDateCandidates(
		folded,
		todayYear,
		todayMonth,
		todayDay,
	);

	for (const candidate of selectedDateCandidates) {
		if (!candidate.allowed) {
			return { ok: false, reason: 'unsupported_date' };
		}
	}

	const allowedDateSpans: Span[] = [];
	for (const candidate of selectedDateCandidates) {
		let start = candidate.start;
		if (candidate.extendPrecedingNgay) {
			const prefix = folded.slice(0, start);
			const ngayMatch = /(?<![a-z0-9])ngay\s+$/.exec(prefix);
			if (ngayMatch) {
				start -= ngayMatch[0].length;
			}
		}
		allowedDateSpans.push({ start, end: candidate.end });
	}

	const allowedDateTimeSpans = collectAllowedDateTimeSpans(folded);
	const phoneSpans = collectPhoneSpans(folded);

	const masked = new Array<boolean>(folded.length).fill(false);
	for (const span of allowedDateSpans) {
		markMasked(masked, span);
	}
	for (const span of allowedDateTimeSpans) {
		markMasked(masked, span);
	}
	for (const span of phoneSpans) {
		markMasked(masked, span);
	}

	const explicitCandidates: AmountCandidate[] = [];
	const bareCandidates: AmountCandidate[] = [];
	let invalidFlag = false;
	let scaleAmbiguityFlag = false;

	const numberRegex = /\d+(?:[.,]\d+)*/g;
	let numberMatch: RegExpExecArray | null;
	while ((numberMatch = numberRegex.exec(folded)) !== null) {
		const token = numberMatch[0];
		const tokStart = numberMatch.index;
		const tokEnd = tokStart + token.length;

		if (overlapsMasked(masked, tokStart, tokEnd)) {
			continue;
		}
		if (tokStart > 0 && isAsciiDigit(folded.charAt(tokStart - 1))) {
			continue;
		}
		if (tokEnd < folded.length && isAsciiDigit(folded.charAt(tokEnd))) {
			continue;
		}

		let negative = false;
		if (tokStart > 0 && folded.charAt(tokStart - 1) === '-') {
			const before = tokStart >= 2 ? folded.charAt(tokStart - 2) : '';
			if (before === '' || !/[a-z0-9]/.test(before)) {
				negative = true;
			}
		}
		const prefix = folded.slice(0, tokStart);
		if (/(?<![a-z0-9])am\s*$/.test(prefix)) {
			negative = true;
		}

		const rest = folded.slice(tokEnd);
		const unitMatch = UNIT_REGEX.exec(rest);
		const explicit = unitMatch !== null;
		let multiplier = BigInt(1);
		let spanEnd = tokEnd;
		if (unitMatch) {
			multiplier = getUnitMultiplier(unitMatch[1]);
			spanEnd = tokEnd + unitMatch[0].length;
		}

		const parsed = parseNumberToken(token);
		if (parsed.malformed) {
			if (explicit) {
				invalidFlag = true;
			}
			continue;
		}

		const scaleAmbiguous =
			parsed.twoGroupThousand && multiplier > BigInt(1);
		let numerator = parsed.numerator * multiplier;
		if (negative) {
			numerator = -numerator;
		}
		const denominator = parsed.denominator;

		if (!explicit && numerator < BigInt(1000) * denominator) {
			continue;
		}

		if (scaleAmbiguous) {
			scaleAmbiguityFlag = true;
		}

		const isInteger = numerator % denominator === BigInt(0);
		const valueBig = isInteger ? numerator / denominator : BigInt(0);
		const minBig = BigInt(AMOUNT_MIN);
		const maxBig = BigInt(AMOUNT_MAX);
		const minSafeBig = BigInt(Number.MIN_SAFE_INTEGER);
		const maxSafeBig = BigInt(Number.MAX_SAFE_INTEGER);
		const isValid =
			isInteger &&
			valueBig >= minBig &&
			valueBig <= maxBig &&
			valueBig >= minSafeBig &&
			valueBig <= maxSafeBig;

		if (!isValid) {
			invalidFlag = true;
			continue;
		}

		const candidate: AmountCandidate = {
			amount: Number(valueBig),
			foldedStart: tokStart,
			foldedEnd: spanEnd,
		};
		if (explicit) {
			explicitCandidates.push(candidate);
		} else {
			bareCandidates.push(candidate);
		}
	}

	if (invalidFlag) {
		return { ok: false, reason: 'invalid_amount' };
	}
	if (scaleAmbiguityFlag || explicitCandidates.length > 1) {
		return { ok: false, reason: 'ambiguous_amount' };
	}

	let chosen: AmountCandidate;
	if (explicitCandidates.length === 1) {
		chosen = explicitCandidates[0];
	} else {
		if (bareCandidates.length > 1) {
			return { ok: false, reason: 'ambiguous_amount' };
		}
		if (bareCandidates.length === 0) {
			return { ok: false, reason: 'missing_amount' };
		}
		chosen = bareCandidates[0];
	}

	const stripSpans: Span[] = [
		...allowedDateSpans,
		...allowedDateTimeSpans,
		{ start: chosen.foldedStart, end: chosen.foldedEnd },
	];

	const origIntervals: Array<[number, number]> = [];
	for (const span of stripSpans) {
		if (span.start >= span.end) {
			continue;
		}
		origIntervals.push([
			origStart[span.start],
			origEnd[span.end - 1],
		]);
	}
	origIntervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

	const mergedIntervals: Array<[number, number]> = [];
	for (const interval of origIntervals) {
		const last = mergedIntervals[mergedIntervals.length - 1];
		if (last && interval[0] <= last[1]) {
			if (interval[1] > last[1]) {
				last[1] = interval[1];
			}
		} else {
			mergedIntervals.push([interval[0], interval[1]]);
		}
	}

	let stripped = '';
	let cursor = 0;
	for (const interval of mergedIntervals) {
		if (interval[0] > cursor) {
			stripped += rawInput.slice(cursor, interval[0]);
		}
		if (interval[1] > cursor) {
			cursor = interval[1];
		}
	}
	stripped += rawInput.slice(cursor);

	let description = stripped
		.replace(/[\u0000-\u0008\u000E-\u001F\u007F-\u009F]/g, '')
		.replace(/[\t\n\r\v\f]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	description = description
		.replace(TRIM_PUNCTUATION_REGEX_LEADING, '')
		.replace(TRIM_PUNCTUATION_REGEX_TRAILING, '');

	if (description.length === 0) {
		return { ok: false, reason: 'missing_description' };
	}

	const descriptionCodePoints = Array.from(description);
	if (descriptionCodePoints.length > DESCRIPTION_MAX_LENGTH) {
		description = descriptionCodePoints
			.slice(0, DESCRIPTION_MAX_LENGTH)
			.join('');
	}

	return {
		ok: true,
		amount: chosen.amount,
		description,
	};
}
