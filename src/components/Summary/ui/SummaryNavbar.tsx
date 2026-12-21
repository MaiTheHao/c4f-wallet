'use client';
import React from 'react';
import { LayoutDashboard, PieChart } from 'lucide-react';
import { ChartType } from '../types';

interface SummaryNavbarProps {
	activeTab: ChartType;
	onTabChange: (tab: ChartType) => void;
}

export function SummaryNavbar({ activeTab, onTabChange }: SummaryNavbarProps) {
	const tabs = [
		{ id: 'overview' as ChartType, label: 'Tổng quan', icon: LayoutDashboard },
		{ id: 'categories' as ChartType, label: 'Danh mục', icon: PieChart },
	];

	return (
		<div className='flex p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-xl mb-6 self-start backdrop-blur-sm border border-slate-200/80 dark:border-slate-700 w-fit'>
			{tabs.map((tab) => {
				const Icon = tab.icon;
				const isActive = activeTab === tab.id;
				return (
					<button
						key={tab.id}
						type='button'
						data-testid={`summary-tab-${tab.id}`}
						aria-pressed={isActive}
						onClick={() => onTabChange(tab.id)}
						className={`
							relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer
							${
								isActive
									? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm ring-1 ring-slate-900/5 dark:ring-slate-700'
									: 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
							}
						`}
					>
						<Icon size={16} />
						{tab.label}
					</button>
				);
			})}
		</div>
	);
}
