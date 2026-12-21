'use client';
import React, { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, TooltipItem } from 'chart.js';
import { useUIContext } from '@/context/ui-context/useUIContext';

ChartJS.register(ArcElement, Tooltip, Legend);

interface CategoryChartProps {
	balance: Record<string, number>;
	formatAmount: (amount: number) => string;
}

const HIDDEN_AMOUNT = '•••••• đ';

const CATEGORY_COLORS = [
	'#6366f1',
	'#8b5cf6',
	'#ec4899',
	'#f97316',
	'#eab308',
	'#06b6d4',
	'#10b981',
	'#3b82f6',
	'#f43f5e',
	'#84cc16',
	'#a855f7',
	'#f59e0b',
	'#0ea5e9',
	'#14b8a6',
	'#64748b',
	'#ef4444',
	'#d946ef',
	'#22c55e',
	'#facc15',
];

export function CategoryChart({ balance, formatAmount }: CategoryChartProps) {
	const { theme, hideAmounts } = useUIContext();

	const categoryData = useMemo(() => {
		const categories = Object.keys(balance).filter(
			(key) => key !== 'income' && key !== 'expense' && key !== 'balance',
		);
		const data = categories.map((cat) => balance[cat]);
		const labels = categories.map((cat) => cat.charAt(0).toUpperCase() + cat.slice(1));

		return {
			labels,
			datasets: [
				{
					data,
					backgroundColor: CATEGORY_COLORS,
					borderWidth: 0,
					hoverOffset: 15,
					borderRadius: 4,
					cutout: '75%',
				},
			],
		};
	}, [balance]);

	const topCategories = useMemo(() => {
		const entries = Object.entries(balance)
			.filter(([key, value]) => key !== 'income' && key !== 'expense' && key !== 'balance' && value > 0)
			.sort((a, b) => b[1] - a[1]);
		const total = entries.reduce((sum, [, value]) => sum + value, 0);
		const top = entries.slice(0, 5);
		const rest = entries.slice(5);
		const restTotal = rest.reduce((sum, [, value]) => sum + value, 0);
		const items = top.map(([name, value], index) => ({
			name,
			value,
			percent: total > 0 ? (value / total) * 100 : 0,
			color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
		}));
		if (restTotal > 0) {
			items.push({
				name: 'Danh mục khác',
				value: restTotal,
				percent: total > 0 ? (restTotal / total) * 100 : 0,
				color: '#94a3b8',
			});
		}
		return items;
	}, [balance]);

	const chartOptions = useMemo(
		() => ({
			responsive: true,
			maintainAspectRatio: false,
			plugins: {
				legend: {
					display: true,
					position: 'bottom' as const,
					labels: {
						usePointStyle: true,
						pointStyle: 'circle' as const,
						padding: 16,
						color: theme === 'dark' ? '#cbd5e1' : '#475569',
						font: { size: 11, weight: '600' as const },
					},
				},
				tooltip: {
					backgroundColor: theme === 'dark' ? 'rgba(15, 23, 42, 0.98)' : 'rgba(17, 24, 39, 0.95)',
					padding: 14,
					cornerRadius: 12,
					titleColor: '#f8fafc',
					bodyColor: '#e2e8f0',
					callbacks: {
						label: (context: TooltipItem<'doughnut'>) => {
							const value = context.raw as number;
							return hideAmounts ? ` ${HIDDEN_AMOUNT}` : ` ${formatAmount(value)} đ`;
						},
					},
				},
			},
		}),
		[formatAmount, hideAmounts, theme],
	);

	if (categoryData.labels.length === 0) {
		return (
			<div className='flex flex-col items-center justify-center p-10 text-slate-400'>
				<span className='text-sm font-medium'>Không có dữ liệu danh mục</span>
			</div>
		);
	}

	return (
		<div className='relative flex flex-col items-center justify-center w-full gap-5'>
			<div className='w-[240px] h-[260px] md:w-[280px] md:h-[300px] relative z-10'>
				<Doughnut data={categoryData} options={chartOptions as any} />
			</div>

			<div data-testid='category-top-list' className='w-full max-w-sm space-y-2.5'>
				<p className='text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500'>
					Top danh mục chi tiêu
				</p>
				{topCategories.map((item) => (
					<div key={item.name} data-testid='category-top-item' className='space-y-1'>
						<div className='flex items-center justify-between gap-2 text-xs'>
							<span className='flex items-center gap-2 min-w-0 font-medium text-slate-700 dark:text-slate-200'>
								<span
									className='w-2.5 h-2.5 rounded-full shrink-0'
									style={{ backgroundColor: item.color }}
								/>
								<span className='truncate'>{item.name}</span>
							</span>
							<span className='font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0'>
								{item.percent.toFixed(1)}%
								<span className='text-slate-400 dark:text-slate-500 ml-2 font-normal'>
									{hideAmounts ? HIDDEN_AMOUNT : `${formatAmount(item.value)} đ`}
								</span>
							</span>
						</div>
						<div className='h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden'>
							<div
								className='h-full rounded-full transition-all duration-500'
								style={{ width: `${Math.min(100, item.percent)}%`, backgroundColor: item.color }}
							/>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
