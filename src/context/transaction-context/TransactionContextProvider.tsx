'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { TransactionContext } from './TransactionContext';
import {
	Transaction,
	PaginationInfo,
	TransactionFormValues,
} from '@/lib/types/transaction.types';
import { TransactionApiService } from '@/lib/services/api/transaction-api.service';
import { useFilterContext } from '@/context/filter-context/useFilterContext';
import { useUIContext } from '@/context/ui-context/useUIContext';

export function TransactionContextProvider({ children }: { children: React.ReactNode }) {
	const [transactions, setTransactions] = useState<Transaction[]>([]);
	const [pagination, setPagination] = useState<PaginationInfo>({
		page: 1,
		limit: 10,
		total: 0,
		totalPages: 0,
	});
	const [limit, setLimitState] = useState(10);
	const [loading, setLoading] = useState(false);

	const { timeRange, debouncedSearch, type, category, from, to, sort } = useFilterContext();
	const { toast } = useUIContext();

	const fetchTransactions = useCallback(
		async (page = 1) => {
			setLoading(true);
			try {
				const result = await TransactionApiService.getList(page, limit, {
					timeRange: timeRange === 'all' ? undefined : timeRange,
					search: debouncedSearch || undefined,
					type: type === 'all' ? undefined : type,
					category: category || undefined,
					from: timeRange === 'custom' ? from || undefined : undefined,
					to: timeRange === 'custom' ? to || undefined : undefined,
					sort,
				});
				if (result.success && result.data) {
					setTransactions(result.data.data);
					setPagination({
						page: result.data.page,
						limit: result.data.limit,
						total: result.data.total,
						totalPages: result.data.totalPages,
					});
				} else {
					setTransactions([]);
					setPagination((prev) => ({ ...prev, total: 0, totalPages: 0 }));
				}
			} catch (error) {
				console.error('Không thể tải danh sách giao dịch:', error);
			}
			setLoading(false);
		},
		[limit, timeRange, debouncedSearch, type, category, from, to, sort],
	);

	const createTransaction = useCallback(
		async (data: TransactionFormValues): Promise<boolean> => {
			try {
				const result = await TransactionApiService.create(data);
				if (result.success) {
					toast.success('Đã thêm giao dịch thành công.', 'Thành công');
					await fetchTransactions(1);
					return true;
				}
				toast.error(result.error || result.message || 'Không thể thêm giao dịch.');
				return false;
			} catch (error) {
				console.error('❌ Lỗi khi thêm giao dịch', error);
				toast.error('Đã xảy ra lỗi khi thêm giao dịch.');
				return false;
			}
		},
		[fetchTransactions, toast],
	);

	const updateTransaction = useCallback(
		async (id: string, data: TransactionFormValues): Promise<boolean> => {
			try {
				const result = await TransactionApiService.update(id, data);
				if (result.success) {
					toast.success('Đã cập nhật giao dịch thành công.', 'Thành công');
					await fetchTransactions(pagination.page);
					return true;
				}
				toast.error(result.error || result.message || 'Không thể cập nhật giao dịch.');
				return false;
			} catch (error) {
				console.error('❌ Lỗi khi cập nhật giao dịch', error);
				toast.error('Đã xảy ra lỗi khi cập nhật giao dịch.');
				return false;
			}
		},
		[fetchTransactions, pagination.page, toast],
	);

	const deleteTransaction = useCallback(
		async (id: string) => {
			try {
				const result = await TransactionApiService.delete(id);
				if (result.success) {
					toast.success('Giao dịch đã được xóa thành công.', 'Đã xóa!');
					const isLastItemOnPage = transactions.length === 1 && pagination.page > 1;
					await fetchTransactions(isLastItemOnPage ? pagination.page - 1 : pagination.page);
				} else {
					toast.error(result.error || result.message || 'Không thể xóa giao dịch.');
				}
			} catch (error) {
				console.error('❌ Lỗi khi xóa giao dịch', error);
				toast.error('Đã xảy ra lỗi khi xóa giao dịch.');
			}
		},
		[fetchTransactions, pagination.page, transactions.length, toast],
	);

	const deleteBatch = useCallback(
		async (ids: string[]) => {
			if (ids.length === 0) return;
			try {
				const result = await TransactionApiService.deleteBatch(ids);
				if (result.success) {
					toast.success(
						`Đã xóa thành công ${result.data?.deletedCount || ids.length} giao dịch.`,
						'Đã xóa!',
					);
					const isWholePageDeleted =
						transactions.length > 0 &&
						ids.length >= transactions.length &&
						pagination.page > 1;
					await fetchTransactions(isWholePageDeleted ? pagination.page - 1 : pagination.page);
				} else {
					toast.error(result.error || result.message || 'Không thể xóa các giao dịch.');
				}
			} catch (error) {
				console.error('❌ Lỗi khi xóa nhiều giao dịch', error);
				toast.error('Đã xảy ra lỗi khi xóa các giao dịch.');
			}
		},
		[fetchTransactions, pagination.page, transactions.length, toast],
	);

	const setLimit = useCallback((nextLimit: number) => {
		setLimitState(nextLimit);
	}, []);

	useEffect(() => {
		fetchTransactions(1);
	}, [fetchTransactions]);

	const value = useMemo(
		() => ({
			transactions,
			pagination,
			loading,
			fetchTransactions,
			createTransaction,
			updateTransaction,
			deleteTransaction,
			deleteBatch,
			setLimit,
		}),
		[
			transactions,
			pagination,
			loading,
			fetchTransactions,
			createTransaction,
			updateTransaction,
			deleteTransaction,
			deleteBatch,
			setLimit,
		],
	);

	return <TransactionContext.Provider value={value}>{children}</TransactionContext.Provider>;
}
