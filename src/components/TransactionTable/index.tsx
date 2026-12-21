'use client';
import React, { useEffect, useState } from 'react';
import { Section } from '../Section';
import { RefreshCw, Trash2, ListOrdered, Plus, Download } from 'lucide-react';
import { useTransactionContext } from '@/context/transaction-context/useTransactionContext';
import { useBalanceContext } from '@/context/balance-context/useBalanceContext';
import { useFilterContext } from '@/context/filter-context/useFilterContext';
import { useUIContext } from '@/context/ui-context/useUIContext';
import { downloadTransactionsCsv } from '@/lib/utils/csv-export';
import { Transaction } from '@/lib/types/transaction.types';

import { TableDesktop } from './ui/TableDesktop';
import { TableMobile } from './ui/TableMobile';
import { TablePagination } from './ui/TablePagination';
import { useTransactionTable } from './useTransactionTable';

export function TransactionTable() {
  const {
    transactions,
    pagination,
    loading,
    fetchTransactions,
    deleteTransaction,
    deleteBatch,
    setLimit,
  } = useTransactionContext();
  const { refetchSummary } = useBalanceContext();
  const { activeFilterCount, resetFilters } = useFilterContext();
  const { confirm, openCreateModal, openEditModal, hideAmounts } = useUIContext();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.length === 0) return prev;
      const visibleIds = new Set(transactions.map((tx) => tx._id));
      const next = prev.filter((id) => visibleIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [transactions]);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= pagination.totalPages) {
      fetchTransactions(page);
      setSelectedIds([]);
    }
  };

  const handleLimitChange = (nextLimit: number) => {
    setSelectedIds([]);
    setLimit(nextLimit);
  };

  const handleDeleteTransaction = async (id: string) => {
    const accepted = await confirm({
      title: 'Xóa giao dịch?',
      message: 'Bạn có chắc chắn muốn xóa giao dịch này? Hành động này không thể hoàn tác.',
      confirmText: 'Xóa',
      cancelText: 'Hủy',
      variant: 'danger',
    });
    if (!accepted) return;
    try {
      await deleteTransaction(id);
      await refetchSummary();
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    const accepted = await confirm({
      title: `Xóa ${selectedIds.length} giao dịch?`,
      message: `Bạn có chắc chắn muốn xóa ${selectedIds.length} giao dịch đã chọn? Hành động này không thể hoàn tác.`,
      confirmText: `Xóa ${selectedIds.length} giao dịch`,
      cancelText: 'Hủy',
      variant: 'danger',
    });
    if (!accepted) return;
    try {
      await deleteBatch(selectedIds);
      await refetchSummary();
      setSelectedIds([]);
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  const handleExportCsv = () => {
    if (transactions.length === 0) return;
    downloadTransactionsCsv(transactions);
  };

  const toggleSelectAll = () => {
    setSelectedIds(
      selectedIds.length === transactions.length && transactions.length > 0
        ? []
        : transactions.map((t) => t._id),
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const handleEditTransaction = (transaction: Transaction) => {
    openEditModal(transaction);
  };

  const table = useTransactionTable({
    transactions,
    selectedIds,
    hideAmounts,
    onToggleSelectAll: toggleSelectAll,
    onToggleSelect: toggleSelect,
    onDeleteTransaction: handleDeleteTransaction,
    onEditTransaction: handleEditTransaction,
  });

  return (
    <div data-testid='transaction-table'>
      <Section
        icon={<ListOrdered size={20} className='text-indigo-600 dark:text-indigo-400' />}
        title='Lịch sử giao dịch'
        id='transaction-table'
        headerRight={
          <div className='flex items-center gap-2 flex-wrap'>
            {selectedIds.length > 0 && (
              <>
                <span className='text-xs font-semibold text-slate-500 dark:text-slate-400'>
                  {selectedIds.length} đã chọn
                </span>
                <button
                  type='button'
                  data-testid='batch-delete-btn'
                  onClick={handleDeleteSelected}
                  className='px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer'
                  title='Xóa đã chọn'
                >
                  <Trash2 size={14} />
                  Xóa đã chọn
                </button>
              </>
            )}
            <button
              type='button'
              data-testid='table-add-tx-btn'
              onClick={openCreateModal}
              className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer'
            >
              <Plus size={14} />
              Thêm
            </button>
            <button
              type='button'
              data-testid='export-csv-btn'
              onClick={handleExportCsv}
              disabled={transactions.length === 0}
              className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-200 dark:hover:border-emerald-500/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer'
            >
              <Download size={14} />
              Xuất CSV
            </button>
            <button
              type='button'
              onClick={() => fetchTransactions(pagination.page)}
              aria-label='Làm mới'
              className='p-2 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer'
              disabled={loading}
              title='Làm mới'
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        }
      >
        {loading && transactions.length === 0 ? (
          <div className='py-12 text-center text-slate-400 text-sm'>Đang tải dữ liệu...</div>
        ) : transactions.length === 0 ? (
          <div data-testid='empty-state' className='py-12 text-center'>
            <div className='inline-flex p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 mb-3'>
              <ListOrdered size={24} className='text-slate-300 dark:text-slate-600' />
            </div>
            {activeFilterCount > 0 ? (
              <>
                <p className='text-sm font-medium text-slate-600 dark:text-slate-300'>
                  Không tìm thấy giao dịch phù hợp với bộ lọc
                </p>
                <p className='text-xs text-slate-400 dark:text-slate-500 mt-1'>
                  Thử điều chỉnh hoặc xóa bộ lọc để xem tất cả giao dịch.
                </p>
                <button
                  type='button'
                  data-testid='empty-reset-filter-btn'
                  onClick={resetFilters}
                  className='mt-4 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer'
                >
                  Xóa bộ lọc
                </button>
              </>
            ) : (
              <>
                <p className='text-sm font-medium text-slate-600 dark:text-slate-300'>
                  Chưa có giao dịch nào
                </p>
                <p className='text-xs text-slate-400 dark:text-slate-500 mt-1'>
                  Bắt đầu ghi lại thu chi đầu tiên của bạn.
                </p>
                <button
                  type='button'
                  data-testid='empty-add-tx-btn'
                  onClick={openCreateModal}
                  className='mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer'
                >
                  + Thêm giao dịch đầu tiên
                </button>
              </>
            )}
          </div>
        ) : (
          <div>
            <TableDesktop table={table} />
            <TableMobile table={table} />
          </div>
        )}

        {!loading && pagination.total > 0 && (
          <TablePagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            shownCount={transactions.length}
            limit={pagination.limit}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
          />
        )}
      </Section>
    </div>
  );
}
