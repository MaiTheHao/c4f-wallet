'use client';
import React, { useEffect, useState } from 'react';
import { X, ArrowDownRight, ArrowUpRight, Wallet } from 'lucide-react';
import { useUIContext } from '@/context/ui-context/useUIContext';
import { useTransactionContext } from '@/context/transaction-context/useTransactionContext';
import { useBalanceContext } from '@/context/balance-context/useBalanceContext';
import { TRANSACTION_CATEGORIES } from '@/lib/types/transaction.types';
import { AMOUNT_MAX } from '@/lib/const/decision';

const CATEGORIES: readonly string[] = TRANSACTION_CATEGORIES;
const QUICK_AMOUNTS = [
	{ value: 50000, label: '+50k' },
	{ value: 100000, label: '+100k' },
	{ value: 500000, label: '+500k' },
];

interface FormErrors {
	amount?: string;
	description?: string;
}

export function TransactionModal() {
	const { transactionModal, closeTransactionModal } = useUIContext();
	const { createTransaction, updateTransaction } = useTransactionContext();
	const { refetchSummary } = useBalanceContext();

	const { open, mode, transaction } = transactionModal;

	const [type, setType] = useState<'expense' | 'income'>('expense');
	const [amount, setAmount] = useState('');
	const [description, setDescription] = useState('');
	const [category, setCategory] = useState<string>('Khác');
	const [errors, setErrors] = useState<FormErrors>({});
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (!open) return;
		setErrors({});
		setSubmitting(false);
		if (mode === 'edit' && transaction) {
			setType(transaction.type);
			setAmount(String(transaction.amount));
			setDescription(transaction.description);
			setCategory(transaction.category);
		} else {
			setType('expense');
			setAmount('');
			setDescription('');
			setCategory('Khác');
		}
	}, [open, mode, transaction]);

	useEffect(() => {
		if (!open) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				closeTransactionModal();
			}
		};
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [open, closeTransactionModal]);

	if (!open) return null;

	const addQuickAmount = (value: number) => {
		const current = parseInt(amount, 10);
		const next = (Number.isFinite(current) ? current : 0) + value;
		setAmount(String(next));
		setErrors((prev) => ({ ...prev, amount: undefined }));
	};

	const validate = (): FormErrors => {
		const nextErrors: FormErrors = {};
		const numericAmount = Number(amount);
		if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
			nextErrors.amount = 'Số tiền phải lớn hơn 0';
		} else if (!Number.isInteger(numericAmount)) {
			nextErrors.amount = 'Số tiền phải là số nguyên';
		} else if (numericAmount > AMOUNT_MAX) {
			nextErrors.amount = 'Số tiền vượt quá giới hạn cho phép';
		}
		if (!description.trim()) {
			nextErrors.description = 'Nội dung không được để trống';
		}
		return nextErrors;
	};

	const handleSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		const nextErrors = validate();
		setErrors(nextErrors);
		if (Object.keys(nextErrors).length > 0 || submitting) return;

		setSubmitting(true);
		const payload = {
			amount: Number(amount),
			description: description.trim(),
			type,
			category,
		};

		let success = false;
		if (mode === 'edit' && transaction) {
			success = await updateTransaction(transaction._id, payload);
		} else {
			success = await createTransaction(payload);
		}

		setSubmitting(false);
		if (success) {
			await refetchSummary();
			closeTransactionModal();
		}
	};

	return (
		<div
			className='fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm'
			onClick={closeTransactionModal}
			role='presentation'
		>
			<div
				data-testid='transaction-modal'
				role='dialog'
				aria-modal='true'
				aria-labelledby='transaction-modal-title'
				className='w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl animate-fade-slide-up'
				onClick={(event) => event.stopPropagation()}
			>
				<div className='flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800'>
					<div className='flex items-center gap-3'>
						<div className='p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400'>
							<Wallet size={18} />
						</div>
						<h3
							id='transaction-modal-title'
							className='text-base font-bold text-slate-900 dark:text-slate-50'
						>
							{mode === 'edit' ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
						</h3>
					</div>
					<button
						type='button'
						onClick={closeTransactionModal}
						aria-label='Đóng modal giao dịch'
						className='p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer'
					>
						<X size={18} />
					</button>
				</div>

				<form onSubmit={handleSubmit} className='p-6 space-y-5' noValidate>
					<div>
						<label className='block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2'>
							Loại giao dịch
						</label>
						<div className='grid grid-cols-2 gap-2'>
							<button
								type='button'
								data-testid='tx-type-expense'
								aria-pressed={type === 'expense'}
								onClick={() => setType('expense')}
								className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
									type === 'expense'
										? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-400'
										: 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
								}`}
							>
								<ArrowDownRight size={16} />
								Chi tiêu
							</button>
							<button
								type='button'
								data-testid='tx-type-income'
								aria-pressed={type === 'income'}
								onClick={() => setType('income')}
								className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
									type === 'income'
										? 'border-emerald-300 bg-emerald-50 text-emerald-600 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-400'
										: 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
								}`}
							>
								<ArrowUpRight size={16} />
								Thu nhập
							</button>
						</div>
					</div>

					<div>
						<label
							htmlFor='tx-amount-input'
							className='block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2'
						>
							Số tiền (VNĐ)
						</label>
						<input
							id='tx-amount-input'
							data-testid='tx-amount-input'
							type='number'
							min={1}
							step={1}
							inputMode='numeric'
							placeholder='0'
							value={amount}
							onChange={(event) => {
								setAmount(event.target.value);
								setErrors((prev) => ({ ...prev, amount: undefined }));
							}}
							aria-invalid={Boolean(errors.amount)}
							className={`w-full px-4 py-3 rounded-xl border bg-slate-50/80 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100 font-mono text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all ${
								errors.amount
									? 'border-rose-400 dark:border-rose-500'
									: 'border-slate-200 dark:border-slate-700'
							}`}
						/>
						{errors.amount && (
							<p data-testid='tx-amount-error' className='mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400'>
								{errors.amount}
							</p>
						)}
						<div className='flex flex-wrap gap-2 mt-2.5'>
							{QUICK_AMOUNTS.map((item) => (
								<button
									key={item.value}
									type='button'
									data-testid={`tx-quick-amount-${item.value}`}
									onClick={() => addQuickAmount(item.value)}
									className='px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer'
								>
									{item.label}
								</button>
							))}
						</div>
					</div>

					<div>
						<label
							htmlFor='tx-description-input'
							className='block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2'
						>
							Nội dung
						</label>
						<input
							id='tx-description-input'
							data-testid='tx-description-input'
							type='text'
							maxLength={200}
							placeholder='Ví dụ: Ăn sáng, cà phê...'
							value={description}
							onChange={(event) => {
								setDescription(event.target.value);
								setErrors((prev) => ({ ...prev, description: undefined }));
							}}
							aria-invalid={Boolean(errors.description)}
							className={`w-full px-4 py-2.5 rounded-xl border bg-slate-50/80 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all ${
								errors.description
									? 'border-rose-400 dark:border-rose-500'
									: 'border-slate-200 dark:border-slate-700'
							}`}
						/>
						{errors.description && (
							<p
								data-testid='tx-description-error'
								className='mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400'
							>
								{errors.description}
							</p>
						)}
					</div>

					<div>
						<label
							htmlFor='tx-category-select'
							className='block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2'
						>
							Danh mục
						</label>
						<select
							id='tx-category-select'
							data-testid='tx-category-select'
							value={category}
							onChange={(event) => setCategory(event.target.value)}
							className='w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer'
						>
							{CATEGORIES.map((item) => (
								<option key={item} value={item}>
									{item}
								</option>
							))}
						</select>
					</div>

					<div className='flex items-center justify-end gap-2 pt-2'>
						<button
							type='button'
							data-testid='tx-cancel-btn'
							onClick={closeTransactionModal}
							className='px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer'
						>
							Hủy
						</button>
						<button
							type='submit'
							data-testid='tx-submit-btn'
							disabled={submitting}
							className='px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition-colors cursor-pointer'
						>
							{submitting
								? 'Đang lưu...'
								: mode === 'edit'
									? 'Lưu thay đổi'
									: 'Thêm giao dịch'}
						</button>
					</div>
				</form>
			</div>
		</div>
	);
}
