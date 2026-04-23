import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowUpRight, ArrowDownRight, ArrowLeftRight, Trash2, X, SlidersHorizontal, Pencil, ChevronDown } from 'lucide-react';
import { useApp, Transaction, defaultCategories } from '@/context/AppContext';
import TransactionDetailSheet from '@/components/TransactionDetailSheet';
import { formatGregorianDate } from '@/lib/i18n';
import { DestructiveActionDialog } from '@/components/DestructiveActionDialog';

type FilterType = 'all' | 'income' | 'expense' | 'transfer';
type DateFilter = 'all' | 'today' | 'week' | 'month' | 'custom';

function groupByDate(transactions: Transaction[]) {
  const groups: Record<string, Transaction[]> = {};
  transactions.forEach(tx => {
    const d = tx.date;
    if (!groups[d]) groups[d] = [];
    groups[d].push(tx);
  });
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
}

export default function Transactions() {
  const { t, transactions, deleteTransaction, getCategoryName, getCategoryIcon, getWalletName, formatCurrency, language } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    let list = [...transactions];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(tx => getCategoryName(tx.categoryId).toLowerCase().includes(q) || tx.note.toLowerCase().includes(q));
    }
    if (typeFilter !== 'all') list = list.filter(tx => tx.type === typeFilter);
    if (categoryFilter !== 'all') {
      list = list.filter(tx => {
        if (tx.categoryId === categoryFilter) return true;
        const parent = defaultCategories.find(c => c.id === categoryFilter);
        if (parent) return parent.subcategories.some(s => s.id === tx.categoryId);
        return false;
      });
    }
    if (dateFilter !== 'all') {
      const now = new Date();
      list = list.filter(tx => {
        const d = new Date(tx.date);
        if (dateFilter === 'today') return d.toDateString() === now.toDateString();
        if (dateFilter === 'week') { const w = new Date(now); w.setDate(now.getDate() - 7); return d >= w; }
        if (dateFilter === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        if (dateFilter === 'custom' && customFrom && customTo) return d >= new Date(customFrom) && d <= new Date(customTo);
        return true;
      });
    }
    return list;
  }, [transactions, search, typeFilter, dateFilter, categoryFilter, customFrom, customTo, getCategoryName]);

  const grouped = groupByDate(filtered);
  const totalIncome = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  function formatDateHeader(dateStr: string) {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return language === 'am' ? 'ዛሬ' : 'Today';
    if (d.toDateString() === yesterday.toDateString()) return language === 'am' ? 'ትናንት' : 'Yesterday';
    return formatGregorianDate(d, language, 'EEE, dd LLL yyyy');
  }

  const confirmDelete = () => {
    if (!pendingDeleteId) return;
    deleteTransaction(pendingDeleteId);
    setPendingDeleteId(null);
  };

  const hasActiveFilters = typeFilter !== 'all' || dateFilter !== 'all' || categoryFilter !== 'all';
  const activeFilterCount = [typeFilter !== 'all', dateFilter !== 'all', categoryFilter !== 'all'].filter(Boolean).length;

  return (
    <div className="pb-4">
      <div className="bg-card pt-12 pb-4 px-4 border-b border-border sticky top-0 z-20">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-primary text-xl font-semibold">{t('transactions')}</h1>
          <button onClick={() => setShowFilterSheet(true)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm transition-colors ${
              hasActiveFilters ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'
            }`}>
            <SlidersHorizontal size={14} />
            {t('filter')}
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="text" placeholder={t('search')} value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-muted rounded-xl text-sm outline-none border border-transparent focus:border-accent transition-colors" />
          {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2"><X size={14} className="text-muted-foreground" /></button>}
        </div>

        <div className="flex gap-2 mt-3 overflow-x-auto pb-0.5 scrollbar-none">
          {(['all', 'income', 'expense', 'transfer'] as FilterType[]).map(type => (
            <button key={type} onClick={() => setTypeFilter(type)}
              className={`flex-none px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                typeFilter === type
                  ? type === 'income' ? 'bg-success-soft text-success-foreground'
                  : type === 'expense' ? 'bg-danger-soft text-danger-foreground'
                  : type === 'transfer' ? 'bg-brand-soft text-brand-foreground'
                  : 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}>
              {type === 'all' ? t('all') : type === 'income' ? t('income') : type === 'expense' ? t('expense') : t('transfer')}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 && (
        <div className="mx-4 mt-3 bg-card rounded-2xl px-4 py-3 flex gap-4 border border-border">
          <div className="flex-1">
            <p className="text-[11px] text-success-foreground mb-0.5">{t('totalIncome')}</p>
            <p className="text-sm font-semibold text-success-foreground">+{formatCurrency(totalIncome)}</p>
          </div>
          <div className="w-px bg-border" />
          <div className="flex-1">
            <p className="text-[11px] text-danger-foreground mb-0.5">{t('totalExpense')}</p>
            <p className="text-sm font-semibold text-danger-foreground">-{formatCurrency(totalExpense)}</p>
          </div>
          <div className="w-px bg-border" />
          <div className="flex-1">
            <p className="text-[11px] text-muted-foreground mb-0.5">{t('records')}</p>
            <p className="text-sm font-semibold text-foreground">{filtered.length}</p>
          </div>
        </div>
      )}

      <div className="px-4 mt-3 space-y-4">
        {grouped.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">📋</div>
            <p className="text-muted-foreground">{t('noTransactionsFound')}</p>
            {search || hasActiveFilters ? (
              <button onClick={() => { setSearch(''); setTypeFilter('all'); setDateFilter('all'); setCategoryFilter('all'); }} className="mt-2 text-accent text-sm">
                {t('clearFilters')}
              </button>
            ) : (
              <button onClick={() => navigate('/transactions/add')} className="mt-2 text-accent text-sm">{t('addFirst')}</button>
            )}
          </div>
        ) : (
          grouped.map(([date, txs]) => (
            <div key={date}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{formatDateHeader(date)}</span>
                <span className="text-xs text-muted-foreground">{txs.length} {t('records')}</span>
              </div>
              <div className="bg-card rounded-2xl overflow-hidden border border-border shadow-sm">
                {txs.map((tx, i) => (
                  <div key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className={`flex items-center gap-3 p-3.5 cursor-pointer active:bg-muted/50 transition-colors ${i < txs.length - 1 ? 'border-b border-border' : ''}`}>
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base ${
                      tx.type === 'income' ? 'bg-success-soft' : tx.type === 'expense' ? 'bg-danger-soft' : 'bg-brand-soft'
                    }`}>
                      {tx.type === 'transfer' ? <ArrowLeftRight size={16} className="text-brand-foreground" /> : (
                        <span>{getCategoryIcon(tx.categoryId)}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{getCategoryName(tx.categoryId)}</p>
                      <p className="text-xs text-muted-foreground truncate">{tx.note || getWalletName(tx.walletId)}</p>
                    </div>
                    <div className="text-right flex items-center gap-2">
                      <div>
                        <p className={`text-sm font-semibold ${
                          tx.type === 'income' ? 'text-success-foreground' : tx.type === 'expense' ? 'text-danger-foreground' : 'text-brand-foreground'
                        }`}>
                          {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{getWalletName(tx.walletId)}</p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={(e) => { e.stopPropagation(); navigate(`/transactions/edit/${tx.id}`); }}
                          className="w-7 h-7 rounded-lg bg-info-soft flex items-center justify-center">
                          <Pencil size={12} className="text-info-foreground" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); setPendingDeleteId(tx.id); }}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-danger-soft transition-colors">
                          <Trash2 size={13} className="text-danger-foreground" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Transaction Detail Sheet */}
      {selectedTx && (
        <TransactionDetailSheet
          transaction={selectedTx}
          onClose={() => setSelectedTx(null)}
          onEdit={() => { setSelectedTx(null); navigate(`/transactions/edit/${selectedTx.id}`); }}
        />
      )}

      <DestructiveActionDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteId(null); }}
        title={t('deleteWarningTitle')}
        description={t('deleteWarningMessage')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDelete}
      />

      {/* Filter Bottom Sheet */}
      {showFilterSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowFilterSheet(false)} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{t('filter')}</h3>
              <button onClick={() => setShowFilterSheet(false)}><X size={20} className="text-muted-foreground" /></button>
            </div>

            {/* Date Range */}
            <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">{t('dateRange')}</p>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {(['all', 'today', 'week', 'month', 'custom'] as DateFilter[]).map(df => (
                <button key={df} onClick={() => setDateFilter(df)}
                  className={`py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    dateFilter === df ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  } ${df === 'custom' ? 'col-span-2' : ''}`}>
                  {df === 'all' ? t('all') : df === 'today' ? t('today') : df === 'week' ? t('thisWeek') : df === 'month' ? t('thisMonth') : t('customRange')}
                </button>
              ))}
            </div>
            {dateFilter === 'custom' && (
              <div className="flex gap-2 mb-4">
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground">{t('from')}</label>
                  <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-border bg-muted text-sm outline-none" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground">{t('to')}</label>
                  <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-xl border border-border bg-muted text-sm outline-none" />
                </div>
              </div>
            )}

            {/* Category Filter */}
            <p className="text-xs font-semibold text-muted-foreground uppercase mb-2 mt-4">{t('category')}</p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button onClick={() => setCategoryFilter('all')}
                className={`py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  categoryFilter === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}>{t('all')}</button>
              {defaultCategories.map(cat => (
                <button key={cat.id} onClick={() => setCategoryFilter(cat.id)}
                  className={`py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-1 ${
                    categoryFilter === cat.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  }`}>
                  <span>{cat.icon}</span> {language === 'am' ? cat.nameAm : cat.name}
                </button>
              ))}
            </div>

            <button onClick={() => { setTypeFilter('all'); setDateFilter('all'); setCategoryFilter('all'); setCustomFrom(''); setCustomTo(''); setShowFilterSheet(false); }}
              className="w-full py-3 rounded-xl border border-border text-muted-foreground text-sm mb-2">
              {t('clearAll')}
            </button>
            <button onClick={() => setShowFilterSheet(false)}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-sm font-medium">
              {t('apply')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
