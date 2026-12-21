import { createContext } from 'react';
import { Transaction } from '@/lib/types/transaction.types';

export type Theme = 'light' | 'dark';

export interface ToastApi {
	success(message: string, title?: string): void;
	error(message: string, title?: string): void;
	info(message: string, title?: string): void;
}

export interface ToastItem {
	id: number;
	type: 'success' | 'error' | 'info';
	title?: string;
	message: string;
}

export interface ConfirmOptions {
	title: string;
	message?: string;
	confirmText?: string;
	cancelText?: string;
	variant?: 'danger' | 'default';
}

export interface TransactionModalState {
	open: boolean;
	mode: 'create' | 'edit';
	transaction: Transaction | null;
}

export interface UIContextValue {
	theme: Theme;
	toggleTheme: () => void;
	hideAmounts: boolean;
	toggleHideAmounts: () => void;
	transactionModal: TransactionModalState;
	openCreateModal: () => void;
	openEditModal: (tx: Transaction) => void;
	closeTransactionModal: () => void;
	toast: ToastApi;
	toasts: ToastItem[];
	dismissToast: (id: number) => void;
	confirm: (options: ConfirmOptions) => Promise<boolean>;
}

export const UIContext = createContext<UIContextValue | undefined>(undefined);
