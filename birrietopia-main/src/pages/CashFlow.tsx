import React, { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import PageHeader from '@/components/PageHeader';
import { ArrowDownCircle, ArrowUpCircle, Download, FileText, Filter, Store, TrendingUp } from 'lucide-react';

type DateFilter = 'thisWeek' | 'thisMonth' | 'all' | 'custom';

export default function CashFlow() {
  const {
    t,
    transactions,
    debts,
    diftarPeople,
    formatCurrency,
    formatDate,
    language,
    getCategoryName,
    getWalletName,
    closeStore,
    exportDailyCashBook,
    exportMonthlyReport,
    exportTransactionList,
    zReports,
  } = useApp();

  const [dateFilter, setDateFilter] = useState<DateFilter>('thisMonth');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [countedCash, setCountedCash] = useState('');

  const cashFlowEntries = useMemo(() => {
    const entries: {
      id: string;
      date: string;
      type: 'income' | 'expense' | 'transfer' | 'debt_payment';
      typeLabel: string;
      category: string;
      description: string;
      inAmount: number;
      outAmount: number;
      walletId: string;
    }[] = [];

    transactions.forEach((tx) => {
      entries.push({
        id: tx.id,
        date: tx.date,
        type: tx.type,
        typeLabel: tx.type === 'income' ? (language === 'am' ? 'ገቢ' : 'Income')
          : tx.type === 'expense' ? (language === 'am' ? 'ወጪ' : 'Expense')
          : (language === 'am' ? 'ዝውውር' : 'Transfer'),
        category: getCategoryName(tx.categoryId),
        description: tx.note || getCategoryName(tx.categoryId),
        inAmount: tx.type === 'income' ? tx.amount : 0,
        outAmount: tx.type === 'expense' ? tx.amount : 0,
        walletId: tx.walletId,
      });
    });

    debts.forEach((debt) => {
      const person = diftarPeople.find((item) => item.id === debt.personId);
      const personType = person?.type || 'customer';
      debt.payments.forEach((payment) => {
        entries.push({
          id: payment.id,
          date: payment.date,
          type: 'debt_payment',
          typeLabel: language === 'am' ? 'ዕዳ ክፍያ' : 'Debt Payment',
          category: person?.name || (language === 'am' ? 'ያልታወቀ' : 'Unknown'),
          description: `${person?.name || ''} - ${payment.note || debt.description}`,
          inAmount: personType === 'customer' ? payment.amount : 0,
          outAmount: personType === 'supplier' ? payment.amount : 0,
          walletId: payment.walletId || '',
        });
      });
    });

    entries.sort((a, b) => b.date.localeCompare(a.date));
    return entries;
  }, [transactions, debts, diftarPeople, language, getCategoryName]);

  const walletOptions = useMemo(() => {
    const uniqueWalletIds = [...new Set(cashFlowEntries.map((entry) => entry.walletId).filter(Boolean))];
    return uniqueWalletIds.map((walletId) => ({ id: walletId, label: getWalletName(walletId) }));
  }, [cashFlowEntries, getWalletName]);

  const uniqueCategories = useMemo(() => [...new Set(cashFlowEntries.map((entry) => entry.category))], [cashFlowEntries]);

  const filtered = useMemo(() => {
    const now = new Date();
    return cashFlowEntries.filter((entry) => {
      const entryDate = new Date(entry.date);

      if (dateFilter === 'thisWeek') {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        if (entryDate < weekAgo) return false;
      } else if (dateFilter === 'thisMonth') {
        if (entryDate.getMonth() !== now.getMonth() || entryDate.getFullYear() !== now.getFullYear()) return false;
      } else if (dateFilter === 'custom') {
        if (customStart && entry.date < customStart) return false;
        if (customEnd && entry.date > customEnd) return false;
      }

      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (walletFilter !== 'all' && entry.walletId !== walletFilter) return false;

      return true;
    });
  }, [cashFlowEntries, categoryFilter, customEnd, customStart, dateFilter, walletFilter]);

  const totalIn = filtered.reduce((sum, entry) => sum + entry.inAmount, 0);
  const totalOut = filtered.reduce((sum, entry) => sum + entry.outAmount, 0);
  const balance = totalIn - totalOut;

  const entriesWithBalance = useMemo(() => {
    const reversed = [...filtered].reverse();
    let running = 0;
    const result = reversed.map((entry) => {
      running += entry.inAmount - entry.outAmount;
      return { ...entry, runningBalance: running };
    });
    return result.reverse();
  }, [filtered]);

  const handleCloseStore = () => {
    if (!countedCash) return;
    closeStore(Number(countedCash));
    setCountedCash('');
  };

  return (
    <div className="min-h-screen bg-background pb-6">
      <PageHeader
        title={language === 'am' ? 'የገንዘብ ፍሰት' : 'Cash Flow'}
        subtitle={language === 'am' ? 'ሪፖርት' : 'Report'}
      />

      <div className="space-y-5 px-4 pt-2">
        <Section title={language === 'am' ? 'የገንዘብ አጠቃላይ' : 'Cash Flow Summary'}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricCard
              icon={<ArrowDownCircle size={18} className="text-emerald-600" />}
              label={language === 'am' ? 'ገቢ' : 'Cash In'}
              value={formatCurrency(totalIn)}
              tone="success"
            />
            <MetricCard
              icon={<ArrowUpCircle size={18} className="text-red-500" />}
              label={language === 'am' ? 'ወጪ' : 'Cash Out'}
              value={formatCurrency(totalOut)}
              tone="danger"
            />
            <MetricCard
              icon={<TrendingUp size={18} className="text-blue-600" />}
              label={language === 'am' ? 'ቀሪ' : 'Net Cash'}
              value={formatCurrency(balance)}
              tone={balance >= 0 ? 'info' : 'danger'}
            />
          </div>
        </Section>

        <Section title={language === 'am' ? 'እርምጃዎች' : 'Actions'}>
          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <Store size={16} className="text-amber-600" />
                <h3 className="text-sm font-semibold text-foreground">{language === 'am' ? 'ዝጋ ሱቅ' : 'Close Store'}</h3>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                {language === 'am' ? 'የተቆጠረ ገንዘብ በማስገባት የቀኑን መዝገብ ዝጉ።' : 'Enter counted cash to record today’s close.'}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                <input
                  type="number"
                  value={countedCash}
                  onChange={(event) => setCountedCash(event.target.value)}
                  className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  placeholder={language === 'am' ? 'የተቆጠረ ገንዘብ' : 'Counted cash'}
                />
                <button onClick={handleCloseStore} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
                  {language === 'am' ? 'ዝጋ' : 'Close Store'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <FileText size={16} className="text-blue-600" />
                <h3 className="text-sm font-semibold text-foreground">{language === 'am' ? 'ሪፖርቶች እና ማውጫ' : 'Reports & Export'}</h3>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <ActionButton icon={<Download size={14} />} label={language === 'am' ? 'የዕለት ካሽ ቡክ' : 'Daily Cash Book'} onClick={() => exportDailyCashBook()} />
                <ActionButton icon={<Download size={14} />} label={language === 'am' ? 'ወርሃዊ ሪፖርት' : 'PDF Reports'} onClick={() => exportMonthlyReport()} />
                <ActionButton icon={<Download size={14} />} label={language === 'am' ? 'ግብይት ዝርዝር' : 'Export'} onClick={() => exportTransactionList()} />
              </div>
            </div>
          </div>
        </Section>

        <Section title={language === 'am' ? 'ማጣሪያዎች' : 'Filters'}>
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(['thisWeek', 'thisMonth', 'all', 'custom'] as DateFilter[]).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setDateFilter(filter)}
                  className={`rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition-colors ${dateFilter === filter ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                >
                  {filter === 'thisWeek' ? t('thisWeek')
                    : filter === 'thisMonth' ? t('thisMonth')
                    : filter === 'all' ? t('all')
                    : t('customRange')}
                </button>
              ))}
              <button
                onClick={() => setShowFilters((prev) => !prev)}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs ${showFilters ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
              >
                <Filter size={12} /> {t('filter')}
              </button>
            </div>

            {dateFilter === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              </div>
            )}

            {showFilters && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
                  <option value="all">{t('all')} {t('category')}</option>
                  {uniqueCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
                <select value={walletFilter} onChange={(event) => setWalletFilter(event.target.value)} className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
                  <option value="all">{t('all')} {t('wallet')}</option>
                  {walletOptions.map((wallet) => <option key={wallet.id} value={wallet.id}>{wallet.label}</option>)}
                </select>
              </div>
            )}
          </div>
        </Section>

        <Section title={language === 'am' ? 'ሪፖርት እና ታሪክ' : 'Reports / History'}>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">{language === 'am' ? 'የገንዘብ ፍሰት ዝርዝር' : 'Cash Flow List'}</h3>
                <span className="text-[11px] text-muted-foreground">{filtered.length} {t('records')}</span>
              </div>

              {entriesWithBalance.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card py-12 text-center text-muted-foreground">
                  <TrendingUp size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">{language === 'am' ? 'ምንም ግብይት የለም' : 'No transactions found'}</p>
                </div>
              ) : (
                entriesWithBalance.map((entry) => (
                  <div key={entry.id} className="rounded-2xl border border-border bg-card p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${entry.inAmount > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400'}`}>
                          {entry.typeLabel}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{formatDate(entry.date)}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {language === 'am' ? 'ቀሪ' : 'Bal'}: {formatCurrency(entry.runningBalance)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{entry.description}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {entry.category}{entry.walletId ? ` • ${getWalletName(entry.walletId)}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        {entry.inAmount > 0 && <p className="text-sm font-bold text-emerald-600">+{formatCurrency(entry.inAmount)}</p>}
                        {entry.outAmount > 0 && <p className="text-sm font-bold text-red-500">-{formatCurrency(entry.outAmount)}</p>}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{language === 'am' ? 'የሱቅ መዝጊያ ታሪክ' : 'Store Close History'}</h3>
              {zReports.length === 0 ? (
                <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
                  {language === 'am' ? 'እስካሁን የተመዘገበ የመዝጊያ ታሪክ የለም።' : 'No close-store history yet.'}
                </div>
              ) : (
                zReports.slice(0, 5).map((report) => (
                  <div key={report.id} className="rounded-2xl border border-border bg-card p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">{formatDate(report.date)}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {language === 'am' ? 'የተቆጠረ ገንዘብ' : 'Counted Cash'}: {formatCurrency(report.countedCash)}
                        </p>
                      </div>
                      <div className="text-right text-[11px]">
                        <p className="text-muted-foreground">{language === 'am' ? 'ልዩነት' : 'Difference'}</p>
                        <p className={`font-semibold ${report.difference >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {formatCurrency(report.difference)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'success' | 'danger' | 'info';
}) {
  const toneClass = tone === 'success'
    ? 'bg-emerald-50 dark:bg-emerald-950/30'
    : tone === 'danger'
      ? 'bg-red-50 dark:bg-red-950/30'
      : 'bg-blue-50 dark:bg-blue-950/30';

  return (
    <div className={`rounded-2xl p-4 text-center ${toneClass}`}>
      <div className="mb-2 flex justify-center">{icon}</div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-bold text-foreground">{value}</p>
    </div>
  );
}

function ActionButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-xl bg-muted px-3 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/80"
    >
      {icon}
      {label}
    </button>
  );
}
