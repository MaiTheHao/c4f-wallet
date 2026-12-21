'use client';
import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfirmOptions } from '@/context/ui-context/UIContext';

interface ConfirmDialogProps {
	open: boolean;
	options?: ConfirmOptions;
	onAccept: () => void;
	onCancel: () => void;
}

export function ConfirmDialog({ open, options, onAccept, onCancel }: ConfirmDialogProps) {
	useEffect(() => {
		if (!open) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				onCancel();
			}
		};
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [open, onCancel]);

	if (!open || !options) return null;

	const isDanger = options.variant !== 'default';

	return (
		<div
			className='fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm'
			onClick={onCancel}
			role='presentation'
		>
			<div
				data-testid='confirm-dialog'
				role='dialog'
				aria-modal='true'
				aria-labelledby='confirm-dialog-title'
				aria-describedby={options.message ? 'confirm-dialog-description' : undefined}
				className='w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl animate-fade-slide-up'
				onClick={(event) => event.stopPropagation()}
			>
				<div className='flex items-start gap-4'>
					<div
						className={`p-2.5 rounded-xl shrink-0 ${
							isDanger
								? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
								: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'
						}`}
					>
						<AlertTriangle size={20} />
					</div>
					<div className='min-w-0 flex-1'>
						<h3
							id='confirm-dialog-title'
							className='text-base font-bold text-slate-900 dark:text-slate-50'
						>
							{options.title}
						</h3>
						{options.message && (
							<p
								id='confirm-dialog-description'
								className='text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed'
							>
								{options.message}
							</p>
						)}
					</div>
					<button
						type='button'
						onClick={onCancel}
						aria-label='Đóng hộp thoại xác nhận'
						className='shrink-0 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer'
					>
						<X size={16} />
					</button>
				</div>

				<div className='mt-6 flex items-center justify-end gap-2'>
					<button
						type='button'
						data-testid='confirm-dialog-cancel'
						onClick={onCancel}
						className='px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer'
					>
						{options.cancelText || 'Hủy'}
					</button>
					<button
						type='button'
						data-testid='confirm-dialog-accept'
						onClick={onAccept}
						className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer ${
							isDanger
								? 'bg-rose-600 hover:bg-rose-700'
								: 'bg-indigo-600 hover:bg-indigo-700'
						}`}
					>
						{options.confirmText || 'Xác nhận'}
					</button>
				</div>
			</div>
		</div>
	);
}
