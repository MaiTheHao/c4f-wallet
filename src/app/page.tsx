'use client';
import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Sparkles } from 'lucide-react';
import { ChatInterface } from '@/components/ChatInterface';
import { Summary } from '@/components/Summary';
import { TransactionTable } from '@/components/TransactionTable';
import { TransactionContextProvider } from '@/context/transaction-context/TransactionContextProvider';
import { BalanceContextProvider } from '@/context/balance-context/BalanceContextProvider';
import { FilterContextProvider } from '@/context/filter-context/FilterContextProvider';
import { useUIContext } from '@/context/ui-context/useUIContext';
import { HeroKpiCards } from '@/components/HeroKpiCards';
import { FilterBar } from '@/components/FilterBar';
import { TransactionModal } from '@/components/TransactionModal';
import QuickMoveModal from '@/components/QuickMoveModal';

type DashboardView = 'overview' | 'details';

const VIEW_TABS: { id: DashboardView; label: string; icon: React.ReactNode }[] = [
	{
		id: 'overview',
		label: 'Tổng quan & Chat',
		icon: <Sparkles size={15} />,
	},
	{
		id: 'details',
		label: 'Thống kê & Giao dịch',
		icon: <BarChart3 size={15} />,
	},
];

function Dashboard() {
	const { transactionModal, openCreateModal } = useUIContext();
	const [activeView, setActiveView] = useState<DashboardView>('overview');

	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		if (params.get('view') === 'details') {
			setActiveView('details');
		}
	}, []);

	const switchView = useCallback((view: DashboardView) => {
		setActiveView(view);
		const url = new URL(window.location.href);
		if (view === 'overview') {
			url.searchParams.delete('view');
		} else {
			url.searchParams.set('view', view);
		}
		window.history.replaceState(null, '', url.toString());
	}, []);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (transactionModal.open) return;
			if (event.metaKey || event.ctrlKey || event.altKey) return;

			const target = event.target as HTMLElement | null;
			if (target) {
				const tagName = target.tagName;
				if (
					tagName === 'INPUT' ||
					tagName === 'TEXTAREA' ||
					tagName === 'SELECT' ||
					target.isContentEditable
				) {
					return;
				}
			}

			if (event.key === '/') {
				event.preventDefault();
				if (activeView !== 'details') {
					switchView('details');
					requestAnimationFrame(() => {
						const input = document.querySelector<HTMLInputElement>(
							'[data-testid="filter-search-input"]',
						);
						input?.focus();
					});
				} else {
					const input = document.querySelector<HTMLInputElement>(
						'[data-testid="filter-search-input"]',
					);
					input?.focus();
				}
			} else if (event.key === 'n' || event.key === 'N') {
				event.preventDefault();
				openCreateModal();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [transactionModal.open, openCreateModal, activeView, switchView]);

	return (
		<div className='space-y-6'>
			<div className='flex items-center justify-start'>
				<div
					role='tablist'
					aria-label='Chế độ hiển thị bảng điều khiển'
					data-testid='dashboard-view-tabs'
					className='inline-flex p-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 shadow-sm backdrop-blur-sm gap-1'
				>
					{VIEW_TABS.map((tab) => {
						const isActive = activeView === tab.id;
						return (
							<button
								key={tab.id}
								type='button'
								role='tab'
								aria-selected={isActive}
								data-testid={`view-tab-${tab.id}`}
								onClick={() => switchView(tab.id)}
								className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
									isActive
										? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/25'
										: 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800/70'
								}`}
							>
								{tab.icon}
								<span>{tab.label}</span>
							</button>
						);
					})}
				</div>
			</div>

			<div
				data-testid='dashboard-view-overview'
				className={activeView === 'overview' ? 'space-y-6' : 'hidden'}
			>
				<HeroKpiCards />
				<div className='min-w-0'>
					<ChatInterface />
				</div>
			</div>

			<div
				data-testid='dashboard-view-details'
				className={activeView === 'details' ? 'space-y-6' : 'hidden'}
			>
				<FilterBar />
				<Summary />
				<TransactionTable />
			</div>

			<TransactionModal />
			<QuickMoveModal />
		</div>
	);
}

function Page() {
	return (
		<FilterContextProvider>
			<BalanceContextProvider>
				<TransactionContextProvider>
					<Dashboard />
				</TransactionContextProvider>
			</BalanceContextProvider>
		</FilterContextProvider>
	);
}

export default Page;
