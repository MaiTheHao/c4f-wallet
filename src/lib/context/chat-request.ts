import { z } from 'zod';
import { CHAT_MESSAGE_MAX_LENGTH } from '@/lib/const/decision';

const zChatRequestBody = z.object({
	message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX_LENGTH),
});

export type ParseChatRequestBodyResult =
	| { ok: true; message: string }
	| { ok: false };

export function parseChatRequestBody(
	body: unknown,
): ParseChatRequestBodyResult {
	try {
		const result = zChatRequestBody.safeParse(body);
		if (!result.success) {
			return { ok: false };
		}
		return { ok: true, message: result.data.message };
	} catch {
		return { ok: false };
	}
}
