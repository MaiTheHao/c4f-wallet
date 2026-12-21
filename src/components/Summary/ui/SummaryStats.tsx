'use client';
import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { generateFinancialInsight, InsightLevel } from '../utils';
import { useUIContext } from '@/context/ui-context/useUIContext';

interface SummaryStatsProps {
	totalIncome: number;
	totalExpense: number;
	currentBalance: number;
	savingRate: string | number;
	formatAmount: (amount: number) => string;
}

const HIDDEN_AMOUNT = '•••••• đ';

const LEVEL_STYLES: Record<InsightLevel, { dot: string; text: string; bg: string; border: string }> = {
	danger: {
		dot: 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]',
		text: 'text-rose-600 dark:text-rose-400',
		bg: 'bg-rose-50/40 dark:bg-rose-500/10',
		border: 'border-rose-100/60 dark:border-rose-500/20',
	},
	warning: {
		dot: 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]',
		text: 'text-amber-600 dark:text-amber-400',
		bg: 'bg-amber-50/40 dark:bg-amber-500/10',
		border: 'border-amber-100/60 dark:border-amber-500/20',
	},
	neutral: {
		dot: 'bg-slate-400 shadow-[0_0_8px_rgba(148,163,184,0.4)]',
		text: 'text-slate-500 dark:text-slate-400',
		bg: 'bg-slate-50/60 dark:bg-slate-800/50',
		border: 'border-slate-100/60 dark:border-slate-700',
	},
	good: {
		dot: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]',
		text: 'text-emerald-600 dark:text-emerald-400',
		bg: 'bg-emerald-50/40 dark:bg-emerald-500/10',
		border: 'border-emerald-100/60 dark:border-emerald-500/20',
	},
	excellent: {
		dot: 'bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.6)]',
		text: 'text-indigo-600 dark:text-indigo-400',
		bg: 'bg-indigo-50/40 dark:bg-indigo-500/10',
		border: 'border-indigo-100/60 dark:border-indigo-500/20',
	},
};

export function SummaryStats({
	totalIncome,
	totalExpense,
	currentBalance,
	savingRate,
	formatAmount,
}: SummaryStatsProps) {
	const { hideAmounts } = useUIContext();
	const insight = generateFinancialInsight({ income: totalIncome, expense: totalExpense });
	const style = LEVEL_STYLES[insight.level];

	return (
		<div className='flex flex-col justify-center space-y-6'>
			<div className='grid grid-cols-1 gap-3'>
				<div className='flex items-center justify-between p-4 bg-slate-50/60 dark:bg-slate-800/50 rounded-xl border border-slate-100/70 dark:border-slate-700/70 transition-all hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-100 dark:hover:border-emerald-500/30 hover:shadow-sm'>
					<div className='flex items-center gap-3'>
						<div className='text-emerald-500'>
							<TrendingUp size={18} />
						</div>
						<span className='text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider'>
							Thu nhập
						</span>
					</div>
					<span
						data-testid='summary-income'
						className='text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono tracking-tight'
					>
						{hideAmounts ? HIDDEN_AMOUNT : `+${formatAmount(totalIncome)}`}
					</span>
				</div>

				<div className='flex items-center justify-between p-4 bg-slate-50/60 dark:bg-slate-800/50 rounded-xl border border-slate-100/70 dark:border-slate-700/70 transition-all hover:bg-white dark:hover:bg-slate-800 hover:border-rose-100 dark:hover:border-rose-500/30 hover:shadow-sm'>
					<div className='flex items-center gap-3'>
						<div className='text-rose-500'>
							<TrendingDown size={18} />
						</div>
						<span className='text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider'>
							Chi tiêu
						</span>
					</div>
					<span
						data-testid='summary-expense'
						className='text-lg font-bold text-rose-600 dark:text-rose-400 font-mono tracking-tight'
					>
						{hideAmounts ? HIDDEN_AMOUNT : `-${formatAmount(totalExpense)}`}
					</span>
				</div>
			</div>

			<div
				data-testid='summary-saving-insight'
				className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-500 ${style.bg} ${style.border}`}
			>
				<div className={`w-2 h-2 rounded-full animate-pulse transition-all duration-500 ${style.dot}`} />
				<div className='flex items-center flex-wrap gap-3'>
					<span className={`text-xs font-bold ${style.text}`}>Tiết kiệm: {savingRate}%</span>
					<span className={`text-xs font-medium transition-colors duration-500 ${style.text}`}>
						{insight.message}
					</span>
				</div>
			</div>
		</div>
	);
}
