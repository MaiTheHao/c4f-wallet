'use client';
import React, { useEffect, useRef } from 'react';
import { Bot, ArrowUp, Sparkles, AlertCircle, Trash2, Clock } from 'lucide-react';
import { Section } from './Section';
import { useChat } from '@/hooks/useChat';
import { useTransactionContext } from '@/context/transaction-context/useTransactionContext';
import { useBalanceContext } from '@/context/balance-context/useBalanceContext';
import { CHAT_MESSAGE_MAX_LENGTH } from '@/lib/const/decision';

const QUICK_PROMPTS = ['Ăn sáng 35k', 'Cà phê 45k', 'Đổ xăng 100k', 'Lương 15tr'];

export const ChatInterface = React.memo(function ChatInterface() {
	const { message, setMessage, chatHistory, chatLoading, sendMessage, clearHistory } = useChat();
	const { fetchTransactions } = useTransactionContext();
	const { refetchSummary } = useBalanceContext();
	const bottomRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
	}, [chatHistory, chatLoading]);

	const sendAndSync = async (text: string) => {
		if (!text.trim() || chatLoading) return;
		const success = await sendMessage(text);
		if (success) {
			await Promise.all([fetchTransactions(1), refetchSummary()]);
		}
	};

	const handleSubmitChat = async (e: React.FormEvent) => {
		e.preventDefault();
		await sendAndSync(message);
	};

	const formatTime = (timestamp: string) => {
		const date = new Date(timestamp);
		if (Number.isNaN(date.getTime())) return '';
		return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
	};

	return (
		<div data-testid='chat-interface' className='h-full'>
			<Section
				icon={<Sparkles className='text-indigo-600 dark:text-indigo-400' size={18} />}
				title='Trợ lý AI'
				subtitle='Nhập chi tiêu bằng ngôn ngữ tự nhiên'
				id='chat-interface'
				className='h-full flex flex-col'
				headerRight={
					chatHistory.length > 0 ? (
						<button
							type='button'
							data-testid='chat-clear-btn'
							onClick={clearHistory}
							aria-label='Xóa hội thoại'
							className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-500/40 transition-colors cursor-pointer'
						>
							<Trash2 size={14} />
							Xóa hội thoại
						</button>
					) : undefined
				}
			>
				<div className='flex flex-col flex-1 min-h-0'>
					<div className='flex-1 min-h-[260px] max-h-[360px] lg:max-h-none overflow-y-auto px-1 py-2 flex flex-col gap-3'>
						{chatHistory.length === 0 ? (
							<div className='flex flex-col items-center justify-center h-full text-slate-400 my-auto py-6'>
								<div className='bg-indigo-50 dark:bg-indigo-500/10 p-4 rounded-2xl mb-3'>
									<Bot strokeWidth={1.5} className='w-8 h-8 text-indigo-500 dark:text-indigo-400' />
								</div>
								<p className='text-sm font-semibold text-slate-900 dark:text-slate-100'>
									Trợ lý sẵn sàng
								</p>
								<p className='text-xs text-slate-500 dark:text-slate-400 mt-1 text-center'>
									Thử nhập: &quot;Ăn sáng 30k&quot;, &quot;Lương 15tr&quot;
								</p>
								<div className='flex flex-wrap items-center justify-center gap-2 mt-4'>
									{QUICK_PROMPTS.map((prompt) => (
										<button
											key={prompt}
											type='button'
											data-testid='chat-quick-prompt'
											disabled={chatLoading}
											onClick={() => sendAndSync(prompt)}
											className='px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer disabled:opacity-50'
										>
											{prompt}
										</button>
									))}
								</div>
							</div>
						) : (
							<>
								{chatHistory.map((chat, index) => (
									<div
										key={index}
										className={`flex flex-col ${chat.type === 'user' ? 'items-end' : 'items-start'} animate-fade-slide-up`}
									>
										<div
											className={`max-w-[85%] px-4 py-3 text-sm leading-relaxed shadow-sm rounded-2xl ${
												chat.error
													? 'bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20 rounded-tl-sm'
													: chat.type === 'user'
														? 'bg-indigo-600 text-white rounded-tr-sm'
														: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100 rounded-tl-sm'
											}`}
										>
											{chat.error && <AlertCircle size={14} className='inline mr-1 -mt-0.5' />}
											<span className='whitespace-pre-wrap'>{chat.error ? chat.error : chat.content}</span>
										</div>
										<span className='mt-1 px-1 inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500'>
											<Clock size={10} />
											{formatTime(chat.timestamp)}
										</span>
									</div>
								))}

								{chatLoading && (
									<div className='flex justify-start'>
										<div className='bg-slate-100 dark:bg-slate-800 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5 border border-slate-200/60 dark:border-slate-700'>
											<div className='w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce' />
											<div className='w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-75' />
											<div className='w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-150' />
										</div>
									</div>
								)}
							</>
						)}
						<div ref={bottomRef} />
					</div>

					<div className='pt-4 mt-2 border-t border-slate-100 dark:border-slate-800'>
						<form onSubmit={handleSubmitChat} className='relative flex items-center gap-2'>
							<div className='relative flex-1'>
								<input
									aria-label='Nhập tin nhắn cho trợ lý AI'
									className='w-full pl-4 pr-12 py-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 dark:focus:border-indigo-500 transition-all'
									value={message}
									onChange={(e) => setMessage(e.target.value)}
									placeholder='Nhập giao dịch...'
									maxLength={CHAT_MESSAGE_MAX_LENGTH}
									disabled={chatLoading}
								/>
								{message.length >= 800 && (
									<span className='absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400'>
										{message.length} / {CHAT_MESSAGE_MAX_LENGTH}
									</span>
								)}
							</div>

							<button
								type='submit'
								aria-label='Gửi tin nhắn'
								className={`h-[46px] w-[46px] flex items-center justify-center rounded-xl transition-all duration-200 flex-shrink-0 cursor-pointer ${
									chatLoading || !message.trim()
										? 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed'
										: 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 shadow-md shadow-indigo-500/20'
								}`}
								disabled={chatLoading || !message.trim()}
							>
								{chatLoading ? (
									<div className='w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin' />
								) : (
									<ArrowUp className='w-5 h-5' strokeWidth={2.5} />
								)}
							</button>
						</form>
					</div>
				</div>
			</Section>
		</div>
	);
});
