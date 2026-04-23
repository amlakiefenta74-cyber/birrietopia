import React from 'react';
import { X, Pencil, ArrowUpRight, ArrowDownRight, ArrowLeftRight } from 'lucide-react';
import { useApp, Transaction } from '@/context/AppContext';
import { formatGregorianDate, formatGregorianDateTime } from '@/lib/i18n';

interface Props {
  transaction: Transaction;
  onClose: () => void;
  onEdit: () => void;
}

export default function TransactionDetailSheet({ transaction: tx, onClose, onEdit }: Props) {
  const { t, getCategoryName, getCategoryIcon, getWalletName, formatCurrency, language } = useApp();

  const typeLabel = tx.type === 'income' ? t('income') : tx.type === 'expense' ? t('expense') : t('transfer');
  const typeColor = tx.type === 'income' ? 'text-emerald-600' : tx.type === 'expense' ? 'text-red-600' : 'text-purple-600';
  const typeBg = tx.type === 'income' ? 'bg-emerald-100' : tx.type === 'expense' ? 'bg-red-100' : 'bg-purple-100';

  const createdDate = new Date(tx.createdAt);
  const txDate = new Date(tx.date);

  const rows = [
    { label: t('type'), value: typeLabel },
    { label: t('amount'), value: `${tx.type === 'income' ? '+' : '-'}${formatCurrency(tx.amount)}`, className: `${typeColor} font-semibold` },
    { label: t('category'), value: `${getCategoryIcon(tx.categoryId)} ${getCategoryName(tx.categoryId)}` },
    { label: t('paymentMethod'), value: getWalletName(tx.walletId) },
    ...(tx.toWalletId ? [{ label: t('to'), value: getWalletName(tx.toWalletId) }] : []),
    { label: t('date'), value: formatGregorianDate(txDate, language, 'EEEE, dd LLLL yyyy') },
    { label: t('time'), value: formatGregorianDateTime(createdDate, language, 'HH:mm') },
    { label: t('note'), value: tx.note || '-' },
    { label: t('createdAt'), value: formatGregorianDateTime(createdDate, language) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-foreground/40" onClick={onClose} />
      <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-foreground font-semibold">{t('transactionDetails')}</h3>
          <div className="flex items-center gap-2">
            <button onClick={onEdit} className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center">
              <Pencil size={14} className="text-blue-500" />
            </button>
            <button onClick={onClose}><X size={20} className="text-muted-foreground" /></button>
          </div>
        </div>

        <div className="flex items-center gap-3 mb-5 p-4 rounded-2xl bg-muted">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg ${typeBg}`}>
            {tx.type === 'income' ? <ArrowUpRight size={22} className="text-emerald-600" /> :
             tx.type === 'expense' ? <ArrowDownRight size={22} className="text-red-600" /> :
             <ArrowLeftRight size={22} className="text-purple-600" />}
          </div>
          <div>
            <p className="text-lg font-semibold text-foreground">{getCategoryName(tx.categoryId)}</p>
            <p className={`text-xl font-bold ${typeColor}`}>
              {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
            </p>
          </div>
        </div>

        <div className="space-y-0">
          {rows.map((row, i) => (
            <div key={i} className={`flex items-start justify-between py-3 ${i < rows.length - 1 ? 'border-b border-border' : ''}`}>
              <span className="text-xs text-muted-foreground">{row.label}</span>
              <span className={`text-sm text-right max-w-[60%] ${row.className || 'text-foreground'}`}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
