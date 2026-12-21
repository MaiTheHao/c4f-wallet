'use client';
import React from 'react';
import { Search, X, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useFilterContext } from '@/context/filter-context/useFilterContext';
import { TimeRange, TransactionTypeFilter } from '@/context/filter-context/FilterContext';
import { TRANSACTION_CATEGORIES } from '@/lib/types/transaction.types';

const TIME_RANGES: { id: TimeRange; label: string }[] = [
	{ id: 'all', label: 'Tất cả' },
	{ id: 'today', label: 'Hôm nay' },
	{ id: 'week', label: 'Tuần này' },
	{ id: 'month', label: 'Tháng này' },
	{ id: 'custom', label: 'Tùy chọn' },
];

const TYPE_OPTIONS: { id: TransactionTypeFilter; label: string }[] = [
	{ id: 'all', label: 'Tất cả' },
	{ id: 'income', label: 'Thu nhập' },
	{ id: 'expense', label: 'Chi tiêu' },
];

const CATEGORIES: readonly string[] = TRANSACTION_CATEGORIES;

export function FilterBar() {
	const {
		timeRange,
		search,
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
	} = useFilterContext();

	return (
		<div
			data-testid='filter-bar'
			className='rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-4 shadow-sm space-y-4'
		>
			<div className='flex flex-col lg:flex-row lg:items-center gap-3'>
				<div className='relative flex-1 min-w-0'>
					<Search
						size={16}
						className='absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none'
					/>
					<input
						type='text'
						data-testid='filter-search-input'
						aria-label='Tìm kiếm giao dịch'
						placeholder='Tìm kiếm theo nội dung...'
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						className='w-full pl-10 pr-20 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 dark:focus:border-indigo-500 transition-all'
					/>
					<div className='absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5'>
						{search && (
							<button
								type='button'
								aria-label='Xóa tìm kiếm'
								onClick={() => setSearch('')}
								className='p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer'
							>
								<X size={14} />
							</button>
						)}
						<kbd className='hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-mono font-semibold text-slate-400'>
							/
						</kbd>
					</div>
				</div>

				<div className='flex items-center gap-2 flex-wrap'>
					<div className='inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700'>
						{TYPE_OPTIONS.map((option) => (
							<button
								key={option.id}
								type='button'
								data-testid={`filter-type-${option.id}`}
								aria-pressed={type === option.id}
								onClick={() => setType(option.id)}
								className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
									type === option.id
										? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
										: 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
								}`}
							>
								{option.label}
							</button>
						))}
					</div>

					<select
						data-testid='filter-category-select'
						aria-label='Lọc theo danh mục'
						value={category}
						onChange={(event) => setCategory(event.target.value)}
						className='px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer'
					>
						<option value=''>Tất cả danh mục</option>
						{CATEGORIES.map((item) => (
							<option key={item} value={item}>
								{item}
							</option>
						))}
					</select>

					<select
						data-testid='filter-sort-select'
						aria-label='Sắp xếp giao dịch'
						value={sort}
						onChange={(event) => setSort(event.target.value as typeof sort)}
						className='px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer'
					>
						<option value='newest'>Mới nhất</option>
						<option value='oldest'>Cũ nhất</option>
						<option value='amount_desc'>Số tiền giảm dần</option>
						<option value='amount_asc'>Số tiền tăng dần</option>
					</select>

					<button
						type='button'
						data-testid='filter-reset-btn'
						onClick={resetFilters}
						className='inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-200 dark:hover:border-indigo-500/40 transition-colors cursor-pointer'
					>
						<RotateCcw size={14} />
						Xóa bộ lọc
						{activeFilterCount > 0 && (
							<span className='inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold'>
								{activeFilterCount}
							</span>
						)}
					</button>
				</div>
			</div>

			<div className='flex flex-wrap items-center gap-2'>
				<span className='inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500 mr-1'>
					<SlidersHorizontal size={13} />
					Thời gian
				</span>
				{TIME_RANGES.map((range) => (
					<button
						key={range.id}
						type='button'
						data-testid={`filter-time-${range.id}`}
						aria-pressed={timeRange === range.id}
						onClick={() => setTimeRange(range.id)}
						className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
							timeRange === range.id
								? 'bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-500/20'
								: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/40'
						}`}
					>
						{range.label}
					</button>
				))}

				{timeRange === 'custom' && (
					<div className='flex items-center gap-2 ml-1 flex-wrap'>
						<input
							type='date'
							data-testid='filter-date-from'
							aria-label='Từ ngày'
							value={from}
							onChange={(event) => setFrom(event.target.value)}
							className='px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30'
						/>
						<span className='text-xs text-slate-400'>—</span>
						<input
							type='date'
							data-testid='filter-date-to'
							aria-label='Đến ngày'
							value={to}
							onChange={(event) => setTo(event.target.value)}
							className='px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30'
						/>
					</div>
				)}
			</div>
		</div>
	);
}
