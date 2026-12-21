'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
	FilterContext,
	SortOption,
	TimeRange,
	TransactionTypeFilter,
} from './FilterContext';

const SEARCH_DEBOUNCE_MS = 300;

export function FilterContextProvider({ children }: { children: React.ReactNode }) {
	const [timeRange, setTimeRange] = useState<TimeRange>('all');
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [type, setType] = useState<TransactionTypeFilter>('all');
	const [category, setCategory] = useState('');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [sort, setSort] = useState<SortOption>('newest');

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(search);
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [search]);

	const resetFilters = useCallback(() => {
		setTimeRange('all');
		setSearch('');
		setDebouncedSearch('');
		setType('all');
		setCategory('');
		setFrom('');
		setTo('');
		setSort('newest');
	}, []);

	const activeFilterCount = useMemo(() => {
		let count = 0;
		if (timeRange !== 'all') count += 1;
		if (search.trim() !== '') count += 1;
		if (type !== 'all') count += 1;
		if (category !== '') count += 1;
		if (sort !== 'newest') count += 1;
		return count;
	}, [timeRange, search, type, category, sort]);

	const value = useMemo(
		() => ({
			timeRange,
			search,
			debouncedSearch,
			type,
			category,
			from,
			to,
			sort,
			activeFilterCount,
			setTimeRange,
			setSearch,
			setType,
			setCategory,
			setFrom,
			setTo,
			setSort,
			resetFilters,
		}),
		[timeRange, search, debouncedSearch, type, category, from, to, sort, activeFilterCount, resetFilters],
	);

	return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}
