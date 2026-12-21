'use client';
import React, { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, TooltipItem } from 'chart.js';
import { useUIContext } from '@/context/ui-context/useUIContext';

ChartJS.register(ArcElement, Tooltip, Legend);

interface OverviewChartProps {
	totalIncome: number;
	totalExpense: number;
	currentBalance: number;
	formatAmount: (amount: number) => string;
}

const HIDDEN_AMOUNT = '•••••• đ';

export function OverviewChart({
	totalIncome,
	totalExpense,
	currentBalance,
	formatAmount,
}: OverviewChartProps) {
	const { theme, hideAmounts } = useUIContext();
	const isPositive = currentBalance >= 0;

	const chartData = useMemo(
		() => ({
			labels: ['Thu nhập', 'Chi tiêu'],
			datasets: [
				{
					data: [totalIncome, totalExpense],
					backgroundColor: ['#10b981', '#f43f5e'],
					hoverBackgroundColor: ['#059669', '#e11d48'],
					borderWidth: 0,
					hoverOffset: 15,
					borderRadius: 4,
					cutout: '82%',
				},
			],
		}),
		[totalIncome, totalExpense],
	);

	const chartOptions = useMemo(
		() => ({
			responsive: true,
			maintainAspectRatio: false,
			plugins: {
				legend: { display: false },
				tooltip: {
					backgroundColor: theme === 'dark' ? 'rgba(15, 23, 42, 0.98)' : 'rgba(17, 24, 39, 0.95)',
					padding: 14,
					cornerRadius: 12,
					titleColor: '#f8fafc',
					bodyColor: '#e2e8f0',
					titleFont: { family: 'ui-sans-serif, system-ui', size: 13 },
					bodyFont: { family: 'ui-sans-serif, system-ui', size: 13, weight: 'bold' as const },
					callbacks: {
						label: (context: TooltipItem<'doughnut'>) => {
							const value = context.raw as number;
							return hideAmounts ? ` ${HIDDEN_AMOUNT}` : ` ${formatAmount(value)} đ`;
						},
					},
				},
			},
			animation: {
				animateScale: true,
				animateRotate: true,
			},
		}),
		[formatAmount, hideAmounts, theme],
	);

	return (
		<div className='relative flex flex-col items-center justify-center'>
			<div className='w-[260px] h-[260px] md:w-[300px] md:h-[300px] relative z-10'>
				<Doughnut data={chartData} options={chartOptions as any} />

				<div className='absolute inset-0 flex flex-col items-center justify-center pointer-events-none'>
					<span className='text-[10px] md:text-xs text-slate-400 font-bold uppercase tracking-widest mb-1'>
						Số dư thực
					</span>
					<span
						className={`text-2xl md:text-3xl font-black tracking-tighter font-mono ${
							isPositive
								? 'text-slate-900 dark:text-slate-50'
								: 'text-rose-600 dark:text-rose-400'
						}`}
					>
						{hideAmounts ? HIDDEN_AMOUNT : formatAmount(currentBalance)}
					</span>
					{!hideAmounts && (
						<span className='text-[10px] md:text-xs text-slate-400 font-medium mt-1 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 rounded-full'>
							VNĐ
						</span>
					)}
				</div>
			</div>
		</div>
	);
}
