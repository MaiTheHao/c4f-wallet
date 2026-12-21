import React from 'react';
import { Transaction, PaginationInfo, TransactionFormValues } from '@/lib/types/transaction.types';

export interface ITransactionContext {
	transactions: Transaction[];
	pagination: PaginationInfo;
	loading: boolean;
	fetchTransactions: (page?: number) => Promise<void>;
	createTransaction: (data: TransactionFormValues) => Promise<boolean>;
	updateTransaction: (id: string, data: TransactionFormValues) => Promise<boolean>;
	deleteTransaction: (id: string) => Promise<void>;
	deleteBatch: (ids: string[]) => Promise<void>;
	setLimit: (limit: number) => void;
}

export const TransactionContext = React.createContext<ITransactionContext | undefined>(undefined);
