import React from 'react';

interface SectionProps {
	icon?: React.ReactNode;
	title: string;
	subtitle?: string;
	children: React.ReactNode;
	headerRight?: React.ReactNode;
	className?: string;
	id?: string;
}

export function Section({ icon, title, subtitle, children, headerRight, className = '', id }: SectionProps) {
	return (
		<section
			id={id}
			className={`bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm shadow-slate-900/[0.03] dark:shadow-black/20 backdrop-blur-sm overflow-hidden ${className}`}
		>
			<div className='px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
				<div className='flex items-center gap-3 min-w-0'>
					{icon && (
						<div className='w-9 h-9 bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0'>
							{icon}
						</div>
					)}
					<div className='min-w-0'>
						<h2 className='text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 tracking-tight'>
							{title}
						</h2>
						{subtitle && (
							<p className='text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium'>
								{subtitle}
							</p>
						)}
					</div>
				</div>
				{headerRight && <div className='shrink-0'>{headerRight}</div>}
			</div>

			<div className='p-4 md:p-6 flex-1 flex flex-col min-h-0'>{children}</div>
		</section>
	);
}
