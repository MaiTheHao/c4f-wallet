'use client';
import { useState } from 'react';
import { ChatMessage } from '@/lib/types/transaction.types';
import { AiApiService } from '@/lib/services/api/ai-api.service';
import { useUIContext } from '@/context/ui-context/useUIContext';

export function useChat() {
	const [chatLoading, setChatLoading] = useState(false);
	const [message, setMessage] = useState('');
	const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
	const { toast } = useUIContext();

	async function sendMessage(msg: string): Promise<boolean> {
		if (!msg.trim()) return false;
		setChatLoading(true);
		setChatHistory((prev) => [
			...prev,
			{ type: 'user', content: msg, timestamp: new Date().toISOString() },
		]);
		try {
			const res = await AiApiService.chat(msg);
			if (res.success && res.data) {
				setChatHistory((prev) => [
					...prev,
					{
						type: 'bot',
						content: res.data?.reply || 'Không có phản hồi từ AI',
						timestamp: new Date().toISOString(),
					},
				]);
				setMessage('');
				setChatLoading(false);
				return true;
			} else {
				setChatHistory((prev) => [
					...prev,
					{
						type: 'bot',
						error: res.error || 'Có lỗi xảy ra, vui lòng thử lại.',
						content: '',
						timestamp: new Date().toISOString(),
					},
				]);
				toast.error(
					res.error || res.message || 'Có lỗi xảy ra, vui lòng thử lại.',
					'Lỗi AI',
				);
			}
		} catch {
			setChatHistory((prev) => [
				...prev,
				{
					type: 'bot',
					content: 'Có lỗi xảy ra, vui lòng thử lại.',
					error: 'Không thể kết nối với AI. Vui lòng thử lại.',
					timestamp: new Date().toISOString(),
				},
			]);
			toast.error('Không thể kết nối với AI. Vui lòng thử lại.', 'Lỗi kết nối');
		}
		setChatLoading(false);
		return false;
	}

	function clearHistory() {
		setChatHistory([]);
		setMessage('');
	}

	return {
		message,
		setMessage,
		chatHistory,
		chatLoading,
		sendMessage,
		clearHistory,
	};
}
