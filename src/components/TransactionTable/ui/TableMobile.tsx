import React from 'react';
import { Table } from '@tanstack/react-table';
import { CheckSquare, Square, ArrowUpRight, ArrowDownRight, Clock, Pencil, Trash2 } from 'lucide-react';
import { Transaction } from '@/lib/types/transaction.types';
import { formatAmount } from '../utils';

export interface TableMobileProps {
  table: Table<Transaction>;
}

const HIDDEN_AMOUNT = '•••••• đ';

export function TableMobile({ table }: TableMobileProps) {
  const meta = table.options.meta;

  return (
    <div className='flex flex-col md:hidden divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800'>
      {table.getRowModel().rows.map((row) => {
        const transaction = row.original;
        const isSelected = meta?.selectedIds.includes(transaction._id);
        const isIncome = transaction.type === 'income';

        return (
          <div
            key={transaction._id}
            data-testid='transaction-card'
            className='flex flex-col gap-3 p-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors'
          >
            <div className='flex items-start justify-between gap-3'>
              <div className='flex items-start gap-3 overflow-hidden flex-1'>
                <button
                  type='button'
                  onClick={() => meta?.onToggleSelect(transaction._id)}
                  aria-label={isSelected ? 'Bỏ chọn giao dịch' : 'Chọn giao dịch'}
                  className='mt-0.5 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors shrink-0 cursor-pointer'
                >
                  {isSelected ? (
                    <CheckSquare size={20} className='text-indigo-600 dark:text-indigo-400' />
                  ) : (
                    <Square size={20} className='text-slate-300 dark:text-slate-600' />
                  )}
                </button>

                <div
                  className={`mt-0.5 p-1.5 rounded-xl shrink-0 ${
                    isIncome
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                      : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                  }`}
                >
                  {isIncome ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                </div>

                <div className='flex flex-col min-w-0 flex-1'>
                  <div className='flex flex-wrap items-center gap-1.5'>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                        isIncome
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
                          : 'bg-slate-100 text-slate-600 dark:bg-rose-500/10 dark:text-rose-400'
                      }`}
                    >
                      {isIncome ? 'Thu nhập' : 'Chi tiêu'}
                    </span>
                    <span className='text-[10px] px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 shrink-0'>
                      {transaction.category}
                    </span>
                  </div>
                  <span className='font-medium text-slate-900 dark:text-slate-100 text-sm mt-1 break-words'>
                    {transaction.description}
                  </span>
                  <div className='flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 mt-1'>
                    <Clock size={12} />
                    <span>
                      {new Date(transaction.createdAt).toLocaleDateString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className='shrink-0 text-right'>
                <span
                  data-testid='mobile-tx-amount'
                  className={`block font-mono font-semibold text-sm ${
                    isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {meta?.hideAmounts ? HIDDEN_AMOUNT : formatAmount(transaction.amount, transaction.type)}
                </span>
              </div>
            </div>

            <div className='flex items-center justify-end gap-2 pl-8'>
              <button
                type='button'
                data-testid='mobile-edit-tx-btn'
                onClick={() => meta?.onEditTransaction(transaction)}
                aria-label='Sửa giao dịch'
                className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-colors cursor-pointer'
              >
                <Pencil size={13} />
                Sửa
              </button>
              <button
                type='button'
                data-testid='mobile-delete-tx-btn'
                onClick={() => meta?.onDeleteTransaction(transaction._id)}
                aria-label='Xóa giao dịch'
                className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors cursor-pointer'
              >
                <Trash2 size={13} />
                Xóa
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
