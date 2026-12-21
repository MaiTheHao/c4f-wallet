import { useEffect, useState, useCallback } from 'react';
import { TransactionApiService, TransactionFilter } from '@/lib/services/api/transaction-api.service';
import { useFilterContext } from '@/context/filter-context/useFilterContext';
import { useUIContext } from '@/context/ui-context/useUIContext';

interface UseCategoryStatsResult {
	stats: Record<string, number> | null;
	loading: boolean;
	error: string | null;
	refetch: () => Promise<void>;
}

export function useCategoryStats(): UseCategoryStatsResult {
	const [stats, setStats] = useState<Record<string, number> | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);

	const { timeRange, debouncedSearch, type, category, from, to } = useFilterContext();
	const { toast } = useUIContext();

	const fetchStats = useCallback(async () => {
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
			const res = await TransactionApiService.getCategoryStats(filter);
			if (!res.success) {
				const errorMsg = res.error || res.message || 'không thể lấy thống kê danh mục';
				setError(errorMsg);
				setStats(null);
				toast.error(errorMsg, 'Lỗi tải thống kê');
			} else {
				setStats(res.data ?? null);
			}
		} catch (err) {
			const errorMsg = (err as Error).message;
			setError(errorMsg);
			setStats(null);
			toast.error(errorMsg, 'Lỗi kết nối');
		} finally {
			setLoading(false);
		}
	}, [timeRange, debouncedSearch, type, category, from, to, toast]);

	useEffect(() => {
		fetchStats();
	}, [fetchStats]);

	return {
		stats,
		loading,
		error,
		refetch: fetchStats,
	};
}
