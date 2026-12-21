'use client';
import React from 'react';
import { Wallet, TrendingUp, TrendingDown, PiggyBank } from 'lucide-react';
import { useBalanceContext } from '@/context/balance-context/useBalanceContext';
import { useUIContext } from '@/context/ui-context/useUIContext';
import { generateFinancialInsight, InsightLevel } from '@/components/Summary/utils';

const HIDDEN_AMOUNT = '•••••• đ';

const INSIGHT_BADGE: Record<InsightLevel, { label: string; className: string }> = {
	danger: {
		label: 'Cần chú ý',
		className: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
	},
	warning: {
		label: 'Thận trọng',
		className: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
	},
	neutral: {
		label: 'Ổn định',
		className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
	},
	good: {
		label: 'Tốt',
		className: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
	},
	excellent: {
		label: 'Xuất sắc',
		className: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400',
	},
};

function formatVnd(amount: number) {
	return `${new Intl.NumberFormat('vi-VN').format(amount)} đ`;
}

function SkeletonCard({ testId }: { testId: string }) {
	return (
		<div
			data-testid={testId}
			className='rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-5 shadow-sm'
		>
			<div className='skeleton-shimmer h-4 w-24 rounded-lg' />
			<div className='skeleton-shimmer h-8 w-36 rounded-lg mt-4' />
			<div className='skeleton-shimmer h-3 w-20 rounded-lg mt-3' />
		</div>
	);
}

export function HeroKpiCards() {
	const { balance, balanceLoading } = useBalanceContext();
	const { hideAmounts } = useUIContext();

	const totalIncome = balance?.income ?? 0;
	const totalExpense = balance?.expense ?? 0;
	const currentBalance = totalIncome - totalExpense;
	const savingRate = totalIncome > 0 ? (currentBalance / totalIncome) * 100 : 0;
	const insight = generateFinancialInsight({ income: totalIncome, expense: totalExpense });
	const badge = INSIGHT_BADGE[insight.level];

	const amountText = (amount: number) => (hideAmounts ? HIDDEN_AMOUNT : formatVnd(amount));

	if (balanceLoading) {
		return (
			<div data-testid='hero-kpi-grid' className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
				<SkeletonCard testId='kpi-balance' />
				<SkeletonCard testId='kpi-income' />
				<SkeletonCard testId='kpi-expense' />
				<SkeletonCard testId='kpi-saving-rate' />
			</div>
		);
	}

	return (
		<div data-testid='hero-kpi-grid' className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'>
			<div
				data-testid='kpi-balance'
				className='relative overflow-hidden rounded-2xl border border-indigo-200/60 dark:border-indigo-500/20 bg-gradient-to-br from-indigo-50 via-white to-white dark:from-indigo-500/10 dark:via-slate-900/90 dark:to-slate-900/90 p-5 shadow-sm'
			>
				<div className='flex items-center justify-between'>
					<span className='text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400'>
						Số dư thực
					</span>
					<span className='p-2 rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'>
						<Wallet size={18} />
					</span>
				</div>
				<p
					className={`mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight font-mono ${
						currentBalance < 0
							? 'text-rose-600 dark:text-rose-400'
							: 'text-slate-900 dark:text-slate-50'
					}`}
				>
					{amountText(currentBalance)}
				</p>
				<p className='text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium'>
					Tổng thu trừ tổng chi
				</p>
			</div>

			<div
				data-testid='kpi-income'
				className='rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-5 shadow-sm'
			>
				<div className='flex items-center justify-between'>
					<span className='text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400'>
						Tổng thu nhập
					</span>
					<span className='p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'>
						<TrendingUp size={18} />
					</span>
				</div>
				<p className='mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight font-mono text-emerald-600 dark:text-emerald-400'>
					+{amountText(totalIncome)}
				</p>
				<p className='text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium'>
					Trong khoảng đã chọn
				</p>
			</div>

			<div
				data-testid='kpi-expense'
				className='rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-5 shadow-sm'
			>
				<div className='flex items-center justify-between'>
					<span className='text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400'>
						Tổng chi tiêu
					</span>
					<span className='p-2 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'>
						<TrendingDown size={18} />
					</span>
				</div>
				<p className='mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight font-mono text-rose-600 dark:text-rose-400'>
					-{amountText(totalExpense)}
				</p>
				<p className='text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium'>
					Trong khoảng đã chọn
				</p>
			</div>

			<div
				data-testid='kpi-saving-rate'
				className='rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-5 shadow-sm'
			>
				<div className='flex items-center justify-between'>
					<span className='text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400'>
						Tỷ lệ tiết kiệm
					</span>
					<span className='p-2 rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400'>
						<PiggyBank size={18} />
					</span>
				</div>
				<p className='mt-3 text-2xl sm:text-[28px] font-extrabold tracking-tight font-mono text-slate-900 dark:text-slate-50'>
					{savingRate.toFixed(1)}%
				</p>
				<div className='mt-2 flex items-center gap-2'>
					<span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${badge.className}`}>
						{badge.label}
					</span>
				</div>
			</div>
		</div>
	);
}
