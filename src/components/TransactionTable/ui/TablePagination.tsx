import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  total: number;
  shownCount: number;
  limit: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

const PAGE_SIZES = [5, 10, 20];

export function TablePagination({
  currentPage,
  totalPages,
  total,
  shownCount,
  limit,
  onPageChange,
  onLimitChange,
}: TablePaginationProps) {
  const safeTotalPages = Math.max(totalPages, 1);

  return (
    <div className='px-4 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900/40'>
      <div className='flex items-center gap-3 flex-wrap justify-center'>
        <span className='text-xs font-medium text-slate-500 dark:text-slate-400'>
          Hiển thị {shownCount} / {total} giao dịch
        </span>
        <select
          data-testid='page-size-select'
          aria-label='Số dòng mỗi trang'
          value={limit}
          onChange={(event) => onLimitChange(Number(event.target.value))}
          className='px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer'
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size} / trang
            </option>
          ))}
        </select>
      </div>

      <div className='flex items-center gap-2'>
        <button
          type='button'
          data-testid='pagination-prev'
          aria-label='Trang trước'
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className='p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer'
        >
          <ChevronLeft size={18} className='text-slate-700 dark:text-slate-300' />
        </button>

        <span className='text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono tracking-wider px-1'>
          Trang {currentPage} / {safeTotalPages}
        </span>

        <button
          type='button'
          data-testid='pagination-next'
          aria-label='Trang sau'
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= safeTotalPages}
          className='p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer'
        >
          <ChevronRight size={18} className='text-slate-700 dark:text-slate-300' />
        </button>
      </div>
    </div>
  );
}
