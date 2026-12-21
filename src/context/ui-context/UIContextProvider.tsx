'use client';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	ConfirmOptions,
	Theme,
	ToastApi,
	ToastItem,
	TransactionModalState,
	UIContext,
} from './UIContext';
import { AppHeader } from '@/components/AppHeader';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Transaction } from '@/lib/types/transaction.types';

interface PendingConfirm {
	options: ConfirmOptions;
	resolve: (value: boolean) => void;
}

const TOAST_DURATION_MS = 4000;

export function UIContextProvider({ children }: { children: React.ReactNode }) {
	const [theme, setTheme] = useState<Theme>('light');
	const [hideAmounts, setHideAmounts] = useState(false);
	const [transactionModal, setTransactionModal] = useState<TransactionModalState>({
		open: false,
		mode: 'create',
		transaction: null,
	});
	const [toasts, setToasts] = useState<ToastItem[]>([]);
	const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
	const pendingConfirmRef = useRef<PendingConfirm | null>(null);
	const toastIdRef = useRef(0);
	const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

	useEffect(() => {
		try {
			const storedTheme = localStorage.getItem('c4f-theme');
			const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
			const resolved: Theme =
				storedTheme === 'dark' || storedTheme === 'light'
					? storedTheme
					: prefersDark
						? 'dark'
						: 'light';
			setTheme(resolved);
			document.documentElement.classList.toggle('dark', resolved === 'dark');

			const storedHide = localStorage.getItem('c4f-hide-amounts');
			setHideAmounts(storedHide === '1' || storedHide === 'true');
		} catch {
			// localStorage may be unavailable in restricted environments
		}
	}, []);

	useEffect(() => {
		return () => {
			timersRef.current.forEach((timer) => clearTimeout(timer));
		};
	}, []);

	const toggleTheme = useCallback(() => {
		setTheme((prev) => {
			const next: Theme = prev === 'dark' ? 'light' : 'dark';
			document.documentElement.classList.toggle('dark', next === 'dark');
			try {
				localStorage.setItem('c4f-theme', next);
			} catch {
				// ignore storage failures
			}
			return next;
		});
	}, []);

	const toggleHideAmounts = useCallback(() => {
		setHideAmounts((prev) => {
			const next = !prev;
			try {
				localStorage.setItem('c4f-hide-amounts', next ? '1' : '0');
			} catch {
				// ignore storage failures
			}
			return next;
		});
	}, []);

	const openCreateModal = useCallback(() => {
		setTransactionModal({ open: true, mode: 'create', transaction: null });
	}, []);

	const openEditModal = useCallback((tx: Transaction) => {
		setTransactionModal({ open: true, mode: 'edit', transaction: tx });
	}, []);

	const closeTransactionModal = useCallback(() => {
		setTransactionModal({ open: false, mode: 'create', transaction: null });
	}, []);

	const dismissToast = useCallback((id: number) => {
		setToasts((prev) => prev.filter((toast) => toast.id !== id));
	}, []);

	const toast = useMemo<ToastApi>(() => {
		const push = (type: ToastItem['type'], message: string, title?: string) => {
			const id = ++toastIdRef.current;
			setToasts((prev) => [...prev, { id, type, message, title }]);
			const timer = setTimeout(() => {
				setToasts((prev) => prev.filter((item) => item.id !== id));
			}, TOAST_DURATION_MS);
			timersRef.current.push(timer);
		};

		return {
			success: (message, title) => push('success', message, title),
			error: (message, title) => push('error', message, title),
			info: (message, title) => push('info', message, title),
		};
	}, []);

	const confirm = useCallback((options: ConfirmOptions) => {
		return new Promise<boolean>((resolve) => {
			if (pendingConfirmRef.current) {
				pendingConfirmRef.current.resolve(false);
			}
			const next = { options, resolve };
			pendingConfirmRef.current = next;
			setPendingConfirm(next);
		});
	}, []);

	const settleConfirm = useCallback((result: boolean) => {
		const current = pendingConfirmRef.current;
		pendingConfirmRef.current = null;
		current?.resolve(result);
		setPendingConfirm(null);
	}, []);

	const value = useMemo(
		() => ({
			theme,
			toggleTheme,
			hideAmounts,
			toggleHideAmounts,
			transactionModal,
			openCreateModal,
			openEditModal,
			closeTransactionModal,
			toast,
			toasts,
			dismissToast,
			confirm,
		}),
		[
			theme,
			toggleTheme,
			hideAmounts,
			toggleHideAmounts,
			transactionModal,
			openCreateModal,
			openEditModal,
			closeTransactionModal,
			toast,
			toasts,
			dismissToast,
			confirm,
		],
	);

	return (
		<UIContext.Provider value={value}>
			<div className='min-h-screen flex flex-col'>
				<AppHeader />
				<main className='flex-1'>
					<div className='max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8'>{children}</div>
				</main>
				<footer className='border-t border-slate-200/70 dark:border-slate-800 py-6 text-center'>
					<small className='text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wider'>
						&copy; {new Date().getFullYear()} Sổ Thu Chi
					</small>
				</footer>
			</div>
			<ToastContainer toasts={toasts} onDismiss={dismissToast} />
			<ConfirmDialog
				open={pendingConfirm !== null}
				options={pendingConfirm?.options}
				onCancel={() => settleConfirm(false)}
				onAccept={() => settleConfirm(true)}
			/>
		</UIContext.Provider>
	);
}
