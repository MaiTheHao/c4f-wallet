import React from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { Transaction } from '@/lib/types/transaction.types';
import { CheckSquare, Square, ArrowUpRight, ArrowDownRight, Trash2, Pencil } from 'lucide-react';
import { formatAmount } from './utils';
import './table-types';

const HIDDEN_AMOUNT = '•••••• đ';

export const columns: ColumnDef<Transaction>[] = [
  {
    id: 'select',
    meta: {
      headerClassName: 'text-center w-12',
      cellClassName: 'text-center',
    },
    header: ({ table }) => {
      const meta = table.options.meta;
      const rowCount = table.getRowCount();
      const selectedCount = meta?.selectedIds.length || 0;
      const isAllSelected = rowCount > 0 && selectedCount === rowCount;

      return (
        <button
          type='button'
          onClick={meta?.onToggleSelectAll}
          aria-label={isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          className='p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer'
          title={isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
        >
          {isAllSelected ? (
            <CheckSquare size={18} className='text-indigo-600 dark:text-indigo-400' />
          ) : (
            <Square size={18} className='text-slate-400' />
          )}
        </button>
      );
    },
    cell: ({ row, table }) => {
      const meta = table.options.meta;
      const isSelected = meta?.selectedIds.includes(row.original._id);

      return (
        <button
          type='button'
          onClick={() => meta?.onToggleSelect(row.original._id)}
          aria-label={isSelected ? 'Bỏ chọn giao dịch' : 'Chọn giao dịch'}
          className='p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors cursor-pointer'
        >
          {isSelected ? (
            <CheckSquare size={18} className='text-indigo-600 dark:text-indigo-400' />
          ) : (
            <Square size={18} className='text-slate-300 dark:text-slate-600' />
          )}
        </button>
      );
    },
  },
  {
    accessorKey: 'createdAt',
    header: 'Thời gian',
    meta: {
      headerClassName: 'text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-32',
      cellClassName: 'whitespace-nowrap',
    },
    cell: ({ row }) => {
      const date = new Date(row.original.createdAt);
      return (
        <div className='flex flex-col'>
          <span className='text-sm font-medium text-slate-900 dark:text-slate-100'>
            {date.toLocaleDateString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
            })}
          </span>
          <span className='text-xs text-slate-400 dark:text-slate-500 font-mono'>
            {date.toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'description',
    header: 'Nội dung',
    meta: {
      headerClassName: 'text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider',
      cellClassName: '',
    },
    cell: ({ row }) => {
      return (
        <div className='flex items-center gap-2'>
          {row.original.type === 'income' ? (
            <ArrowUpRight size={16} className='text-emerald-500 shrink-0' />
          ) : (
            <ArrowDownRight size={16} className='text-rose-500 shrink-0' />
          )}
          <span className='text-sm text-slate-700 dark:text-slate-200 font-medium truncate max-w-[200px]'>
            {row.original.description}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'type',
    header: 'Loại',
    meta: {
      headerClassName: 'text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-28',
      cellClassName: '',
    },
    cell: ({ row }) => {
      const isIncome = row.original.type === 'income';
      return (
        <span
          data-testid='tx-type-badge'
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
            isIncome
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
              : 'bg-slate-100 text-slate-600 dark:bg-rose-500/10 dark:text-rose-400'
          }`}
        >
          {isIncome ? 'Thu nhập' : 'Chi tiêu'}
        </span>
      );
    },
  },
  {
    accessorKey: 'category',
    header: 'Danh mục',
    meta: {
      headerClassName: 'text-left text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-40',
      cellClassName: '',
    },
    cell: ({ row }) => {
      return (
        <span className='inline-flex items-center px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900'>
          {row.original.category}
        </span>
      );
    },
  },
  {
    accessorKey: 'amount',
    header: 'Số tiền (VNĐ)',
    meta: {
      headerClassName: 'text-right text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-40',
      cellClassName: 'text-right whitespace-nowrap',
    },
    cell: ({ row, table }) => {
      const hideAmounts = table.options.meta?.hideAmounts;
      return (
        <span
          data-testid='tx-amount'
          className={`text-sm font-mono font-semibold tracking-tight ${
            row.original.type === 'income'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {hideAmounts ? HIDDEN_AMOUNT : formatAmount(row.original.amount, row.original.type)}
        </span>
      );
    },
  },
  {
    id: 'actions',
    meta: {
      headerClassName: 'text-center text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-24',
      cellClassName: 'text-center',
    },
    header: '',
    cell: ({ row, table }) => {
      const meta = table.options.meta;
      return (
        <div className='flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity'>
          <button
            type='button'
            data-testid='edit-tx-btn'
            onClick={() => meta?.onEditTransaction(row.original)}
            aria-label='Sửa giao dịch'
            title='Sửa'
            className='p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-lg transition-all focus:opacity-100 cursor-pointer'
          >
            <Pencil size={16} />
          </button>
          <button
            type='button'
            data-testid='delete-tx-btn'
            onClick={() => meta?.onDeleteTransaction(row.original._id)}
            aria-label='Xóa giao dịch'
            title='Xóa'
            className='p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-all focus:opacity-100 cursor-pointer'
          >
            <Trash2 size={16} />
          </button>
        </div>
      );
    },
  },
];
