import React from 'react';

export interface IBalanceContext {
	balance: Record<string, number> | null;
	balanceLoading: boolean;
	balanceError: string | null;
	categoryStats: Record<string, number> | null;
	categoryLoading: boolean;
	categoryError: string | null;
	refetchBalance: () => Promise<void>;
	refetchCategoryStats: () => Promise<void>;
	refetchSummary: () => Promise<void>;
}

export const BalanceContext = React.createContext<IBalanceContext | undefined>(undefined);
