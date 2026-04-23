import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, TrendingDown, BarChart2, ArrowUpRight, ArrowDownRight, Download, ChevronRight, FileText, Table, FileSpreadsheet, Wallet } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart as RPieChart, Pie, Cell, Area, AreaChart
} from 'recharts';
import { useApp, defaultCategories } from '@/context/AppContext';
import { formatGregorianDate } from '@/lib/i18n';

const COLORS = ['#16A34A', '#2563EB', '#F59E0B', '#EF4444', '#7C3AED', '#EC4899', '#0891B2', '#84CC16'];

function getCatNameForChart(catId: string, lang: string) {
  for (const cat of defaultCategories) {
    if (cat.id === catId) return lang === 'am' ? cat.nameAm : cat.name;
    const sub = cat.subcategories.find(s => s.id === catId);
    if (sub) return lang === 'am' ? cat.nameAm : cat.name;
  }
  return catId;
}

type DateFilter = 'today' | 'week' | 'month' | 'custom';

export default function Analytics() {
  const { transactions, formatCurrency, language, totalIncome, totalExpense, netProfit, getCategoryName, getWalletName, t } = useApp();
  const navigate = useNavigate();
  const [exportFilter, setExportFilter] = useState<DateFilter>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [showExport, setShowExport] = useState(false);

  const monthlyData = (() => {
    const now = new Date();
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = formatGregorianDate(d, language, 'LLL');
      const monthTxs = transactions.filter(tx => {
        const td = new Date(tx.date);
        return td.getMonth() === d.getMonth() && td.getFullYear() === d.getFullYear();
      });
      const income = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      data.push({ month: monthStr, income, expense, profit: income - expense });
    }
    return data;
  })();

  const expenseByCategory = (() => {
    const catMap: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(tx => {
      const catName = getCatNameForChart(tx.categoryId, language);
      catMap[catName] = (catMap[catName] || 0) + tx.amount;
    });
    return Object.entries(catMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  })();

  const dailyTrend = (() => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const data = [];
    let runningBalance = 0;
    for (let day = 1; day <= Math.min(daysInMonth, now.getDate()); day++) {
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayTxs = transactions.filter(t => t.date === dateStr);
      const income = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      runningBalance += income - expense;
      if (income > 0 || expense > 0 || day === 1) data.push({ day: `${day}`, income, expense, balance: runningBalance });
    }
    return data;
  })();

  const isProfit = netProfit >= 0;
  const formatK = (val: number) => val >= 1000 ? `${(val / 1000).toFixed(0)}k` : String(val);

  // Export logic
  const getFilteredForExport = () => {
    const now = new Date();
    return transactions.filter(tx => {
      const d = new Date(tx.date);
      if (exportFilter === 'today') return d.toDateString() === now.toDateString();
      if (exportFilter === 'week') { const w = new Date(now); w.setDate(now.getDate() - 7); return d >= w; }
      if (exportFilter === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      if (exportFilter === 'custom' && customFrom && customTo) return d >= new Date(customFrom) && d <= new Date(customTo);
      return true;
    });
  };

  function downloadFile(content: string, filename: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    a.click(); URL.revokeObjectURL(url);
  }

  const handleExportCSV = () => {
    const list = getFilteredForExport();
    const headers = ['Date', 'Type', 'Amount', 'Category', 'Wallet', 'Note'];
    const rows = list.map(tx => [tx.date, tx.type, tx.amount, getCategoryName(tx.categoryId), getWalletName(tx.walletId), `"${tx.note}"`].join(','));
    downloadFile([headers.join(','), ...rows].join('\n'), `birrietopia_report_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  const handleExportExcel = () => {
    const list = getFilteredForExport();
    const headers = ['Date', 'Type', 'Amount', 'Category', 'Wallet', 'Note'];
    const rows = list.map(tx => [tx.date, tx.type, tx.amount, getCategoryName(tx.categoryId), getWalletName(tx.walletId), tx.note].join('\t'));
    downloadFile([headers.join('\t'), ...rows].join('\n'), `birrietopia_report_${new Date().toISOString().split('T')[0]}.xls`, 'application/vnd.ms-excel');
  };

  const handleExportPDF = () => {
    // Simple text-based report for now
    const list = getFilteredForExport();
    const totalInc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    let report = `BIRRIETOPIA - Financial Report\n${'='.repeat(40)}\n`;
    report += `Date: ${formatGregorianDate(new Date(), language)}\nPeriod: ${exportFilter}\n\n`;
    report += `Total Income: ${formatCurrency(totalInc)}\nTotal Expense: ${formatCurrency(totalExp)}\nNet: ${formatCurrency(totalInc - totalExp)}\n\n`;
    report += `${'='.repeat(40)}\nTransactions (${list.length})\n${'='.repeat(40)}\n\n`;
    list.forEach(tx => {
      report += `${tx.date} | ${tx.type.toUpperCase()} | ${formatCurrency(tx.amount)} | ${getCategoryName(tx.categoryId)} | ${tx.note}\n`;
    });
    downloadFile(report, `birrietopia_report_${new Date().toISOString().split('T')[0]}.txt`, 'text/plain');
  };

  const tooltipStyle = { borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.12)', fontSize: 12 };

  return (
    <div className="pb-4">
      <div className="pt-12 pb-5 px-4 relative overflow-hidden bg-brand-blue-dark">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
        <h1 className="text-primary-foreground text-xl font-semibold mb-1 relative z-10">{t('reports')}</h1>
        <p className="text-brand-blue text-xs relative z-10">{t('thisMonthReport')}</p>
      </div>

      <div className="px-4 mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <KPICard label={t('totalIncome')} value={formatCurrency(totalIncome)}
            icon={<ArrowUpRight size={16} className="text-accent" />} bg="bg-brand-green-light" valueColor="text-primary" />
          <KPICard label={t('totalExpense')} value={formatCurrency(totalExpense)}
            icon={<ArrowDownRight size={16} className="text-destructive" />} bg="bg-destructive/10" valueColor="text-destructive" />
          <KPICard label={isProfit ? t('profit') : t('loss')}
            value={`${isProfit ? '+' : ''}${formatCurrency(netProfit)}`}
            icon={isProfit ? <TrendingUp size={16} className="text-accent" /> : <TrendingDown size={16} className="text-destructive" />}
            bg={isProfit ? "bg-brand-green-light" : "bg-destructive/10"} valueColor={isProfit ? "text-primary" : "text-destructive"} />
          <KPICard label={t('profitMargin')}
            value={totalIncome > 0 ? `${Math.round((netProfit / totalIncome) * 100)}%` : '—'}
            icon={<BarChart2 size={16} className="text-brand-blue" />} bg="bg-brand-blue/10"
            valueColor={isProfit ? "text-brand-blue" : "text-destructive"} />
        </div>

        {/* Cash Flow Link */}
        <button onClick={() => navigate('/cashflow')}
          className="w-full flex items-center gap-3 p-3.5 bg-card rounded-2xl border border-border active:bg-muted">
          <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center">
            <Wallet size={18} className="text-primary" />
          </div>
          <div className="flex-1 text-left">
            <p className="text-sm font-semibold text-foreground">{t('cashFlow')}</p>
            <p className="text-[10px] text-muted-foreground">{t('cashFlowReport')}</p>
          </div>
          <ChevronRight size={16} className="text-muted-foreground" />
        </button>

        {/* Monthly Chart */}
        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-foreground text-sm font-semibold">{t('monthlyOverview')}</h2>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-accent inline-block" />{t('income')}</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-destructive inline-block" />{t('expense')}</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={monthlyData} barSize={12} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickFormatter={formatK} width={32} />
              <Tooltip formatter={(val: number) => [`ETB ${val.toLocaleString()}`, '']} contentStyle={tooltipStyle} />
              <Bar dataKey="income" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Daily Trend */}
        {dailyTrend.length > 1 && (
          <div className="bg-card rounded-2xl p-4 border border-border">
            <h2 className="text-foreground text-sm font-semibold mb-4">{t('dailyProfitTrend')}</h2>
            <ResponsiveContainer width="100%" height={140}>
              <AreaChart data={dailyTrend}>
                <defs>
                  <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} tickFormatter={formatK} width={32} />
                <Tooltip formatter={(val: number) => [`ETB ${val.toLocaleString()}`, 'Balance']} contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="balance" stroke="#16A34A" strokeWidth={2} fill="url(#balanceGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Expense Pie */}
        {expenseByCategory.length > 0 && (
          <div className="bg-card rounded-2xl p-4 border border-border">
            <h2 className="text-foreground text-sm font-semibold mb-4">{t('expenseBreakdown')}</h2>
            <div className="flex gap-4 items-center">
              <ResponsiveContainer width={140} height={140}>
                <RPieChart>
                  <Pie data={expenseByCategory} cx="50%" cy="50%" innerRadius={35} outerRadius={65} dataKey="value" strokeWidth={0}>
                    {expenseByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(val: number) => [`ETB ${val.toLocaleString()}`, '']} contentStyle={{ borderRadius: 10, fontSize: 11 }} />
                </RPieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {expenseByCategory.slice(0, 5).map((item, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full flex-none" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="text-xs text-muted-foreground truncate max-w-[80px]">{item.name}</span>
                    </div>
                    <span className="text-xs font-medium text-foreground">{formatK(item.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Export Reports Section */}
        <div className="bg-card rounded-2xl p-4 border border-border">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Download size={16} className="text-primary" />
              <span className="text-sm font-semibold text-foreground">{t('exportReports')}</span>
            </div>
            <button onClick={() => setShowExport(!showExport)}
              className="text-xs text-accent font-medium">{showExport ? t('close') : t('open')}</button>
          </div>

          {showExport && (
            <div className="space-y-3">
              {/* Date filter */}
              <div>
                <p className="text-xs text-muted-foreground mb-2">{t('period')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['today', 'week', 'month', 'custom'] as DateFilter[]).map(f => (
                    <button key={f} onClick={() => setExportFilter(f)}
                      className={`py-2 rounded-xl text-xs font-medium transition-colors ${exportFilter === f ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                      {f === 'today' ? t('today') : f === 'week' ? t('thisWeek') : f === 'month' ? t('thisMonth') : t('customRange')}
                    </button>
                  ))}
                </div>
                {exportFilter === 'custom' && (
                  <div className="flex gap-2 mt-2">
                    <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-border bg-muted text-sm text-foreground outline-none" />
                    <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-border bg-muted text-sm text-foreground outline-none" />
                  </div>
                )}
              </div>

              {/* Export buttons */}
              <div className="space-y-2">
                <button onClick={handleExportCSV} className="w-full flex items-center gap-3 p-3.5 bg-muted rounded-xl active:bg-border">
                  <div className="w-8 h-8 bg-brand-green-light rounded-lg flex items-center justify-center"><FileText size={15} className="text-accent" /></div>
                  <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">CSV</p><p className="text-[10px] text-muted-foreground">{getFilteredForExport().length} {t('records')}</p></div>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </button>
                <button onClick={handleExportExcel} className="w-full flex items-center gap-3 p-3.5 bg-muted rounded-xl active:bg-border">
                  <div className="w-8 h-8 bg-brand-blue/10 rounded-lg flex items-center justify-center"><Table size={15} className="text-brand-blue" /></div>
                  <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">Excel</p><p className="text-[10px] text-muted-foreground">{getFilteredForExport().length} {t('records')}</p></div>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </button>
                <button onClick={handleExportPDF} className="w-full flex items-center gap-3 p-3.5 bg-muted rounded-xl active:bg-border">
                  <div className="w-8 h-8 bg-destructive/10 rounded-lg flex items-center justify-center"><FileSpreadsheet size={15} className="text-destructive" /></div>
                  <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">PDF</p><p className="text-[10px] text-muted-foreground">{getFilteredForExport().length} {t('records')}</p></div>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KPICard({ label, value, icon, bg, valueColor }: { label: string; value: string; icon: React.ReactNode; bg: string; valueColor: string }) {
  return (
    <div className={`${bg} rounded-2xl p-3.5`}>
      <div className="flex items-center gap-1.5 mb-1">{icon}<span className="text-[11px] text-muted-foreground">{label}</span></div>
      <p className={`text-sm font-semibold ${valueColor}`}>{value}</p>
    </div>
  );
}
