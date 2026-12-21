import { useEffect, useState, useCallback } from 'react';
import { TransactionApiService, TransactionFilter } from '@/lib/services/api/transaction-api.service';
import { useFilterContext } from '@/context/filter-context/useFilterContext';
import { useUIContext } from '@/context/ui-context/useUIContext';

type Balance = Record<string, number>;

interface UseBalanceResult {
	balance: Balance | null;
	loading: boolean;
	error: string | null;
	refetch: () => Promise<void>;
}

export function useBalance(): UseBalanceResult {
	const [balance, setBalance] = useState<Balance | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);

	const { timeRange, debouncedSearch, type, category, from, to } = useFilterContext();
	const { toast } = useUIContext();

	const fetchBalance = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const filter: TransactionFilter = {
				timeRange: timeRange === 'all' ? undefined : timeRange,
				search: debouncedSearch || undefined,
				type: type === 'all' ? undefined : type,
				category: category || undefined,
				from: timeRange === 'custom' ? from || undefined : undefined,
				to: timeRange === 'custom' ? to || undefined : undefined,
			};
			const res = await TransactionApiService.getBalance(filter);
			if (!res.success) {
				const errorMsg = res.error || res.message || 'không thể lấy số dư';
				setError(errorMsg);
				setBalance(null);
				toast.error(errorMsg, 'Lỗi tải số dư');
			} else {
				setBalance(res.data ?? null);
			}
		} catch (err) {
			const errorMsg = (err as Error).message;
			setError(errorMsg);
			setBalance(null);
			toast.error(errorMsg, 'Lỗi kết nối');
		} finally {
			setLoading(false);
		}
	}, [timeRange, debouncedSearch, type, category, from, to, toast]);

	useEffect(() => {
		fetchBalance();
	}, [fetchBalance]);

	return {
		balance,
		loading,
		error,
		refetch: fetchBalance,
	};
}
