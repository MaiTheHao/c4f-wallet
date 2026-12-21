'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import {
	X,
	Menu,
	ArrowRight,
	Sparkles,
	Wallet,
	ListOrdered,
	Plus,
} from 'lucide-react';
import { useUIContext } from '@/context/ui-context/useUIContext';

const quickLinks = [
	{ href: '#chat-interface', label: 'Trợ lý AI', icon: <Sparkles size={18} /> },
	{ href: '#summary', label: 'Tổng quan ví', icon: <Wallet size={18} /> },
	{ href: '#transaction-table', label: 'Lịch sử giao dịch', icon: <ListOrdered size={18} /> },
];

export function QuickMoveModal() {
	const [open, setOpen] = useState(false);
	const { openCreateModal } = useUIContext();

	const handleAdd = () => {
		setOpen(false);
		openCreateModal();
	};

	return (
		<>
			<button
				type='button'
				data-testid='quick-move-toggle'
				className={`fixed bottom-6 right-6 z-40 p-3.5 rounded-full shadow-2xl transition-all duration-300 md:bottom-8 md:right-8 cursor-pointer flex items-center justify-center ${
					open
						? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rotate-90 scale-90 ring-2 ring-indigo-500'
						: 'bg-indigo-600 text-white hover:bg-indigo-700 hover:scale-105 shadow-indigo-500/30'
				}`}
				onClick={() => setOpen(!open)}
				aria-label={open ? 'Đóng điều hướng nhanh' : 'Mở điều hướng nhanh'}
			>
				{open ? <X size={22} /> : <Menu size={22} />}
			</button>

			{open && (
				<>
					<div
						className='fixed inset-0 z-30 bg-slate-950/20 backdrop-blur-[2px] transition-opacity'
						onClick={() => setOpen(false)}
					/>

					<div className='fixed bottom-24 right-6 md:right-8 z-40 w-64 animate-fade-slide-up'>
						<div className='bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col'>
							<div className='p-3 border-b border-slate-100 dark:border-slate-800'>
								<button
									type='button'
									data-testid='quick-move-add-tx'
									onClick={handleAdd}
									className='w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer'
								>
									<Plus size={16} />
									Thêm giao dịch
								</button>
							</div>
							<div className='p-2'>
								{quickLinks.map((link) => (
									<Link
										key={link.href}
										href={link.href}
										className='group flex items-center justify-between px-2 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800'
										onClick={() => setOpen(false)}
									>
										<div className='flex items-center gap-3'>
											<span className='p-2 bg-slate-50 dark:bg-slate-800 rounded-lg text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-all'>
												{link.icon}
											</span>
											{link.label}
										</div>
										<ArrowRight
											size={16}
											className='opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
										/>
									</Link>
								))}
							</div>
						</div>
					</div>
				</>
			)}
		</>
	);
}

export default QuickMoveModal;
