import { createContext } from 'react';

export type TimeRange = 'all' | 'today' | 'week' | 'month' | 'custom';
export type TransactionTypeFilter = 'all' | 'income' | 'expense';
export type SortOption = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export interface FilterContextState {
	timeRange: TimeRange;
	search: string;
	debouncedSearch: string;
	type: TransactionTypeFilter;
	category: string;
	from: string;
	to: string;
	sort: SortOption;
	activeFilterCount: number;
	setTimeRange: (range: TimeRange) => void;
	setSearch: (query: string) => void;
	setType: (type: TransactionTypeFilter) => void;
	setCategory: (category: string) => void;
	setFrom: (from: string) => void;
	setTo: (to: string) => void;
	setSort: (sort: SortOption) => void;
	resetFilters: () => void;
}

export const FilterContext = createContext<FilterContextState | undefined>(undefined);
