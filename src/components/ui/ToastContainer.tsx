'use client';
import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastItem } from '@/context/ui-context/UIContext';

interface ToastContainerProps {
	toasts: ToastItem[];
	onDismiss: (id: number) => void;
}

const TYPE_STYLES: Record<ToastItem['type'], { container: string; icon: string }> = {
	success: {
		container:
			'border-emerald-200 bg-white text-slate-800 dark:border-emerald-500/30 dark:bg-slate-900 dark:text-slate-100',
		icon: 'text-emerald-500',
	},
	error: {
		container:
			'border-rose-200 bg-white text-slate-800 dark:border-rose-500/30 dark:bg-slate-900 dark:text-slate-100',
		icon: 'text-rose-500',
	},
	info: {
		container:
			'border-indigo-200 bg-white text-slate-800 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-slate-100',
		icon: 'text-indigo-500',
	},
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
	if (toasts.length === 0) return null;

	return (
		<div
			className='fixed z-[70] top-4 right-4 left-4 sm:left-auto bottom-auto sm:bottom-4 sm:top-auto flex flex-col gap-2 sm:w-80 pointer-events-none'
			aria-live='polite'
		>
			{toasts.map((toast) => {
				const style = TYPE_STYLES[toast.type];
				return (
					<div
						key={toast.id}
						data-testid='toast-item'
						role='status'
						className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-xl shadow-slate-900/10 backdrop-blur animate-fade-slide-up ${style.container}`}
					>
						<span className={`mt-0.5 shrink-0 ${style.icon}`}>
							{toast.type === 'success' && <CheckCircle2 size={18} />}
							{toast.type === 'error' && <AlertCircle size={18} />}
							{toast.type === 'info' && <Info size={18} />}
						</span>
						<div className='min-w-0 flex-1'>
							{toast.title && (
								<p className='text-sm font-semibold leading-tight'>{toast.title}</p>
							)}
							<p className='text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words'>
								{toast.message}
							</p>
						</div>
						<button
							type='button'
							onClick={() => onDismiss(toast.id)}
							aria-label='Đóng thông báo'
							className='shrink-0 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer'
						>
							<X size={14} />
						</button>
					</div>
				);
			})}
		</div>
	);
}
