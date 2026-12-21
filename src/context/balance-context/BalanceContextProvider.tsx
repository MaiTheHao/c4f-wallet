'use client';
import React, { useCallback } from 'react';
import { BalanceContext } from './BalanceContext';
import { useBalance } from '@/hooks/useBalance';
import { useCategoryStats } from '@/hooks/useCategoryStats';

export function BalanceContextProvider({ children }: { children: React.ReactNode }) {
	const { balance, loading: balanceLoading, error: balanceError, refetch: refetchBalance } = useBalance();
	const {
		stats: categoryStats,
		loading: categoryLoading,
		error: categoryError,
		refetch: refetchCategoryStats,
	} = useCategoryStats();

	const refetchSummary = useCallback(async () => {
		await Promise.all([refetchBalance(), refetchCategoryStats()]);
	}, [refetchBalance, refetchCategoryStats]);

	return (
		<BalanceContext.Provider
			value={{
				balance,
				balanceLoading,
				balanceError,
				categoryStats,
				categoryLoading,
				categoryError,
				refetchBalance,
				refetchCategoryStats,
				refetchSummary,
			}}
		>
			{children}
		</BalanceContext.Provider>
	);
}
