import { RowData } from '@tanstack/react-table';
import { Transaction } from '@/lib/types/transaction.types';

export interface TableMetaOptions {
  selectedIds: string[];
  hideAmounts: boolean;
  onToggleSelectAll: () => void;
  onToggleSelect: (id: string) => void;
  onDeleteTransaction: (id: string) => void;
  onEditTransaction: (transaction: Transaction) => void;
}

declare module '@tanstack/react-table' {
  interface TableMeta<TData extends RowData> extends TableMetaOptions {}
  interface ColumnMeta<TData extends RowData, TValue> {
    headerClassName?: string;
    cellClassName?: string;
  }
}
