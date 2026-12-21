'use client';
import React from 'react';
import { NotebookPen, Plus, Eye, EyeOff, Sun, Moon } from 'lucide-react';
import { useUIContext } from '@/context/ui-context/useUIContext';

export function AppHeader() {
	const { theme, toggleTheme, hideAmounts, toggleHideAmounts, openCreateModal } = useUIContext();

	return (
		<header className='sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800 bg-white/75 dark:bg-slate-950/75 backdrop-blur-md'>
			<div className='max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3'>
				<div className='flex items-center gap-3 min-w-0'>
					<div className='bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-500 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/20 shrink-0'>
						<NotebookPen className='w-5 h-5' strokeWidth={2.2} />
					</div>
					<div className='min-w-0'>
						<h1 className='text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate'>
							Sổ Thu Chi
						</h1>
						<p className='text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block'>
							Quản lý tài chính cá nhân
						</p>
					</div>
				</div>

				<div className='flex items-center gap-1.5 sm:gap-2'>
					<button
						type='button'
						data-testid='privacy-toggle'
						aria-pressed={hideAmounts}
						aria-label={hideAmounts ? 'Hiện số tiền' : 'Ẩn số tiền'}
						title={hideAmounts ? 'Hiện số tiền' : 'Ẩn số tiền'}
						onClick={toggleHideAmounts}
						className='p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-200 dark:hover:border-indigo-500/40 transition-colors cursor-pointer'
					>
						{hideAmounts ? <EyeOff size={18} /> : <Eye size={18} />}
					</button>

					<button
						type='button'
						data-testid='theme-toggle'
						aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
						title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
						onClick={toggleTheme}
						className='p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:text-amber-500 dark:hover:text-amber-300 hover:border-amber-200 dark:hover:border-amber-500/40 transition-colors cursor-pointer'
					>
						{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
					</button>

					<button
						type='button'
						data-testid='header-add-tx-btn'
						onClick={openCreateModal}
						className='ml-1 inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-sm font-semibold shadow-lg shadow-indigo-500/25 transition-all cursor-pointer'
					>
						<Plus size={16} strokeWidth={2.5} />
						<span className='hidden sm:inline'>Giao dịch</span>
						<span className='sm:hidden'>Thêm</span>
					</button>
				</div>
			</div>
		</header>
	);
}
