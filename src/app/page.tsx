'use client';
import { useEffect } from 'react';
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

function Dashboard() {
	const { transactionModal, openCreateModal } = useUIContext();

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
				const input = document.querySelector<HTMLInputElement>(
					'[data-testid="filter-search-input"]',
				);
				input?.focus();
			} else if (event.key === 'n' || event.key === 'N') {
				event.preventDefault();
				openCreateModal();
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [transactionModal.open, openCreateModal]);

	return (
		<div className='space-y-6'>
			<HeroKpiCards />
			<FilterBar />

			<div className='grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'>
				<div className='lg:col-span-5 min-w-0 h-full'>
					<ChatInterface />
				</div>
				<div className='lg:col-span-7 min-w-0 h-full'>
					<Summary />
				</div>
			</div>

			<TransactionTable />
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
