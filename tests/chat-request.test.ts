import { describe, expect, it } from 'vitest';
import { parseChatRequestBody } from '@/lib/context/chat-request';
import { CHAT_MESSAGE_MAX_LENGTH } from '@/lib/const/decision';

describe('parseChatRequestBody', () => {
	it('trims a valid message and returns it with ok true', () => {
		expect(parseChatRequestBody({ message: '  Ăn phở 50k  ' })).toEqual({
			ok: true,
			message: 'Ăn phở 50k',
		});
	});

	it('accepts messages of length 1 and 1000', () => {
		expect(parseChatRequestBody({ message: 'a' })).toEqual({
			ok: true,
			message: 'a',
		});
		const max = 'a'.repeat(CHAT_MESSAGE_MAX_LENGTH);
		expect(CHAT_MESSAGE_MAX_LENGTH).toBe(1000);
		expect(parseChatRequestBody({ message: max })).toEqual({
			ok: true,
			message: max,
		});
	});

	it('rejects a message of length 1001', () => {
		const tooLong = 'a'.repeat(CHAT_MESSAGE_MAX_LENGTH + 1);
		expect(parseChatRequestBody({ message: tooLong })).toEqual({ ok: false });
	});

	it('rejects missing, empty, whitespace-only, and non-string messages', () => {
		const invalidBodies: unknown[] = [
			{},
			undefined,
			{ message: undefined },
			{ message: '' },
			{ message: '   \t\n  ' },
			{ message: 123 },
			{ message: true },
			{ message: null },
			{ message: ['hello'] },
			{ message: { text: 'hello' } },
		];
		for (const body of invalidBodies) {
			expect(parseChatRequestBody(body)).toEqual({ ok: false });
		}
	});

	it('rejects non-object top-level bodies', () => {
		expect(parseChatRequestBody(null)).toEqual({ ok: false });
		expect(parseChatRequestBody(undefined)).toEqual({ ok: false });
		expect(parseChatRequestBody('hello')).toEqual({ ok: false });
		expect(parseChatRequestBody(123)).toEqual({ ok: false });
		expect(parseChatRequestBody(['hello'])).toEqual({ ok: false });
	});

	it('never throws for weird inputs', () => {
		const throwingProxy = new Proxy(
			{},
			{
				get() {
					throw new Error('boom');
				},
				has() {
					throw new Error('boom');
				},
				ownKeys() {
					throw new Error('boom');
				},
			},
		);
		const weirdInputs: unknown[] = [
			Symbol('s'),
			NaN,
			Infinity,
			-1,
			undefined,
			null,
			() => 'hello',
			BigInt(1),
			new Date(),
			new Map(),
			new Set(),
			new Proxy([], {
				get() {
					throw new Error('boom');
				},
			}),
			throwingProxy,
		];
		for (const input of weirdInputs) {
			expect(() => parseChatRequestBody(input)).not.toThrow();
			expect(parseChatRequestBody(input)).toEqual({ ok: false });
		}
	});
});
