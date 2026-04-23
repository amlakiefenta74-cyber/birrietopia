import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Moon,
  Package,
  Plus,
  Smartphone,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp, type CalendarType } from '@/context/AppContext';
import { useBusinessMetricsWorker } from '@/hooks/useBusinessMetricsWorker';
import { useBusinessSnapshot } from '@/hooks/useBusinessSnapshot';
import { useNotifications } from '@/notifications/notificationContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const walletIcons: Record<string, React.ElementType> = {
  banknote: Banknote,
  smartphone: Smartphone,
  building2: Building2,
};

const calendarCycle: CalendarType[] = ['auto', 'ethiopian', 'gregorian'];

export default function Dashboard() {
  const {
    t,
    getActiveBudget,
    formatCurrency,
    getCategoryName,
    getWalletName,
    settings,
    language,
    setLanguage,
    getOverdueDays,
    toggleTheme,
    setCalendarType,
    formatDate,
    getResolvedCalendarType,
  } = useApp();
  const { transactions, wallets, diftarPeople, debts, inventory } = useBusinessSnapshot();
  const metrics = useBusinessMetricsWorker({ transactions, wallets, diftarPeople, debts, inventory });
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();
  const [hideBalance, setHideBalance] = useState(false);
  const [showTxTypeDialog, setShowTxTypeDialog] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const activeBudget = getActiveBudget();
  const activeBudgetSpent = activeBudget ? transactions
    .filter((tx) => tx.type === 'expense' && tx.date >= activeBudget.startDate && tx.date <= activeBudget.endDate)
    .reduce((sum, tx) => sum + tx.amount, 0) : 0;
  const lowStockItems = inventory.filter((item) => item.quantity <= item.lowStockThreshold);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('goodMorning') : hour < 17 ? t('goodAfternoon') : t('goodEvening');
  const recentTransactions = transactions.slice(0, 5);
  const isProfit = metrics.netProfit >= 0;
  const todayLabel = useMemo(() => {
    const today = new Date();
    const resolved = getResolvedCalendarType() === 'ethiopian' ? 'ET' : 'GR';
    return `${formatDate(today.toISOString().split('T')[0])} (${resolved})`;
  }, [formatDate, getResolvedCalendarType]);

  const totalReceivable = metrics.totalReceivable;
  const totalPayable = metrics.totalPayable;
  const overdueDebts = debts.filter((debt) => debt.dueDate && new Date(debt.dueDate) < new Date() && debt.paidAmount < debt.amount);
  const netDebtPosition = totalReceivable - totalPayable;

  const cycleCalendarPreference = () => {
    const currentIndex = calendarCycle.indexOf(settings.calendarType);
    const next = calendarCycle[(currentIndex + 1) % calendarCycle.length];
    setCalendarType(next);
  };
  const compact = settings.uiDensity === 'compact';

  return (
    <div className="pb-4">
      <div className={`relative overflow-hidden bg-primary px-4 ${compact ? 'pb-4 pt-8' : 'pb-5 pt-10'}`}>
        <div className="absolute right-0 top-0 h-40 w-40 translate-x-10 -translate-y-10 rounded-full bg-primary-foreground/5" />
        <div className="absolute bottom-0 left-0 h-24 w-24 -translate-x-6 translate-y-6 rounded-full bg-primary-foreground/5" />

        <div className="relative z-10 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-primary-foreground/70">{greeting},</p>
            <h1 className="text-xl font-semibold leading-tight text-primary-foreground">{settings.ownerName}</h1>
            <p className="mt-0.5 text-[11px] text-primary-foreground/80">{settings.businessName}</p>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1 text-[11px] text-primary-foreground/90">
              <CalendarDays size={12} />
              <span>{t('todayInCalendar')}</span>
              <span className="font-medium">{todayLabel}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setLanguage(language === 'en' ? 'am' : 'en')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-foreground/10 text-primary-foreground transition hover:bg-primary-foreground/15"
              aria-label={t('language')}
            >
              <Globe size={15} />
            </button>
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-foreground/10 text-primary-foreground transition hover:bg-primary-foreground/15"
              aria-label={t('darkMode')}
            >
              {settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              onClick={cycleCalendarPreference}
              className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-primary-foreground/10 px-2 text-[10px] font-semibold text-primary-foreground transition hover:bg-primary-foreground/15"
              aria-label={t('calendarMode')}
            >
              {settings.calendarType === 'auto' ? t('auto') : settings.calendarType === 'ethiopian' ? 'ET' : 'GR'}
            </button>
            <button
              onClick={() => setShowNotifications(true)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-primary-foreground/10 text-primary-foreground transition hover:bg-primary-foreground/15"
              aria-label={t('notifications')}
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className={`relative z-10 mt-4 rounded-[24px] border border-primary-foreground/10 bg-primary-foreground/10 backdrop-blur ${compact ? 'p-3.5' : 'p-4'}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-primary-foreground/65">{t('cashOnHand')}</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-primary-foreground">
                {hideBalance ? '••••••' : formatCurrency(metrics.totalCashOnHand)}
              </p>
            </div>
            <button
              onClick={() => setHideBalance((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/10 px-2.5 py-1.5 text-[11px] font-medium text-primary-foreground"
            >
              {hideBalance ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{hideBalance ? t('showBalance') : t('hideBalance')}</span>
            </button>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-3 ${compact ? 'mt-3 gap-2' : 'mt-4 gap-2.5'}`}>
            <MetricCard
              label={t('income')}
              value={hideBalance ? '••••' : formatCurrency(metrics.totalIncome)}
              icon={<ArrowUpRight size={16} className="text-success-foreground" />}
              className="bg-success-soft text-success-foreground"
            />
            <MetricCard
              label={t('expense')}
              value={hideBalance ? '••••' : formatCurrency(metrics.totalExpense)}
              icon={<ArrowDownRight size={16} className="text-danger-foreground" />}
              className="bg-danger-soft text-danger-foreground"
            />
            <MetricCard
              label={isProfit ? t('netProfit') : t('netLoss')}
              value={hideBalance ? '••••' : `${isProfit ? '+' : '-'}${formatCurrency(Math.abs(metrics.netProfit))}`}
              icon={isProfit ? <TrendingUp size={16} className="text-info-foreground" /> : <TrendingDown size={16} className="text-danger-foreground" />}
              className={isProfit ? 'bg-info-soft text-info-foreground' : 'bg-danger-soft text-danger-foreground'}
            />
          </div>
        </div>
      </div>

      <div className={`mt-3 px-4 ${compact ? 'space-y-2.5' : 'space-y-3'}`}>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary">{t('wallets')}</h2>
            <button onClick={() => navigate('/settings')} className="flex items-center gap-1 text-xs text-accent">
              {t('viewAll')} <ChevronRight size={13} />
            </button>
          </div>
          <div className="scrollbar-none -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
            {wallets.map((wallet) => {
              const Icon = walletIcons[wallet.icon] ?? Banknote;
              return (
                <div key={wallet.id} className={`w-36 flex-none rounded-[22px] border border-border bg-card shadow-sm ${compact ? 'p-2.5' : 'p-3'}`}>
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: `${wallet.color}20` }}>
                    <Icon size={16} style={{ color: wallet.color }} />
                  </div>
                  <p className="text-[11px] text-muted-foreground">{language === 'am' ? wallet.nameAm : wallet.name}</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {hideBalance ? '••••••' : formatCurrency(wallet.balance)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-primary">{t('quickActions')}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { icon: Plus, label: t('addTransaction'), surfaceClass: 'bg-success-soft', iconSurfaceClass: 'bg-success-soft/80', iconClass: 'text-success-foreground', action: () => setShowTxTypeDialog(true) },
              { icon: Package, label: t('inventorySuke'), surfaceClass: 'bg-brand-soft', iconSurfaceClass: 'bg-brand-soft/90', iconClass: 'text-brand-foreground', action: () => navigate('/inventory') },
              { icon: Target, label: t('budgetManagement'), surfaceClass: 'bg-neutral-soft', iconSurfaceClass: 'bg-neutral-soft/90', iconClass: 'text-neutral-foreground', action: () => navigate('/budget') },
              { icon: FileText, label: t('invoices'), surfaceClass: 'bg-info-soft', iconSurfaceClass: 'bg-info-soft/90', iconClass: 'text-info-foreground', action: () => navigate('/invoices') },
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.action}
                className={`flex flex-col items-center gap-2 rounded-[22px] transition-transform active:scale-95 ${compact ? 'p-2.5' : 'p-3'} ${item.surfaceClass}`}
              >
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconSurfaceClass}`}>
                  <item.icon size={20} className={item.iconClass} />
                </div>
                <span className="text-center text-[11px] font-medium leading-tight text-foreground/80">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <Dialog open={showTxTypeDialog} onOpenChange={setShowTxTypeDialog}>
          <DialogContent className="max-w-[360px] rounded-3xl">
            <DialogHeader>
              <DialogTitle className="text-center">{t('selectTransactionType')}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { icon: ArrowUpRight, label: t('income'), surfaceClass: 'bg-success-soft', iconSurfaceClass: 'bg-success-soft/70', iconClass: 'text-success-foreground', type: 'income' },
                { icon: ArrowDownRight, label: t('expense'), surfaceClass: 'bg-danger-soft', iconSurfaceClass: 'bg-danger-soft/70', iconClass: 'text-danger-foreground', type: 'expense' },
                { icon: ArrowLeftRight, label: t('transfer'), surfaceClass: 'bg-brand-soft', iconSurfaceClass: 'bg-brand-soft/80', iconClass: 'text-brand-foreground', type: 'transfer' },
              ].map((item) => (
                <button
                  key={item.type}
                  onClick={() => { setShowTxTypeDialog(false); navigate(`/transactions/add?type=${item.type}`); }}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-4 transition-transform active:scale-95 ${item.surfaceClass}`}
                >
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconSurfaceClass}`}>
                    <item.icon size={22} className={item.iconClass} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {(totalReceivable > 0 || totalPayable > 0) && (
          <button onClick={() => navigate('/debter')} className="w-full text-left">
            <div className="rounded-[24px] border border-border bg-card p-3.5 shadow-sm">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen size={16} className="text-brand-amber" />
                  <span className="text-sm font-medium text-foreground">{t('debtSummary')}</span>
                </div>
                <div className="flex items-center gap-2">
                  {overdueDebts.length > 0 && (
                    <span className="flex items-center gap-1 rounded-full bg-danger-soft px-1.5 py-0.5 text-[10px] font-medium text-danger-foreground">
                      <AlertCircle size={10} /> {overdueDebts.length} {t('overdue')}
                    </span>
                  )}
                  <ChevronRight size={16} className="text-muted-foreground" />
                </div>
              </div>
              <div className="mb-2.5 flex gap-2.5">
                <div className="flex-1 rounded-2xl bg-success-soft p-2.5">
                  <p className="mb-1 text-[11px] text-success-foreground">{t('totalReceivable')}</p>
                  <p className="text-sm font-semibold text-success-foreground">{hideBalance ? '••••' : formatCurrency(totalReceivable)}</p>
                </div>
                <div className="flex-1 rounded-2xl bg-danger-soft p-2.5">
                  <p className="mb-1 text-[11px] text-danger-foreground">{t('totalPayable')}</p>
                  <p className="text-sm font-semibold text-danger-foreground">{hideBalance ? '••••' : formatCurrency(totalPayable)}</p>
                </div>
              </div>
              <div className={`flex items-center justify-between rounded-2xl p-2.5 ${netDebtPosition >= 0 ? 'bg-success-soft' : 'bg-danger-soft'}`}>
                <span className="text-[11px] text-muted-foreground">{t('netDebtPosition')}</span>
                <span className={`text-sm font-semibold ${netDebtPosition >= 0 ? 'text-success-foreground' : 'text-danger-foreground'}`}>
                  {hideBalance ? '••••' : `${netDebtPosition >= 0 ? '+' : '-'}${formatCurrency(Math.abs(netDebtPosition))}`}
                </span>
              </div>
            </div>
          </button>
        )}

        {overdueDebts.length > 0 && (
          <div className="rounded-[24px] border border-destructive/20 bg-danger-soft p-3.5">
            <div className="mb-2.5 flex items-center gap-2">
              <AlertCircle size={16} className="text-destructive" />
              <span className="text-sm font-medium text-danger-foreground">{t('overdueDebts')}</span>
            </div>
            <div className="space-y-2">
              {overdueDebts.slice(0, 3).map((debt) => {
                const person = diftarPeople.find((item) => item.id === debt.personId);
                const days = getOverdueDays(debt);
                return (
                  <div key={debt.id} className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-medium text-foreground">{person?.name}</span>
                      <span className="ml-1 text-muted-foreground">— {debt.description}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-danger-foreground">{formatCurrency(debt.amount - debt.paidAmount)}</span>
                      <p className="text-[10px] text-danger-foreground/80">{days} {t('days')} {t('overdue')}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeBudget && (
          <button onClick={() => navigate('/budget')} className="w-full text-left">
            <div className="rounded-[24px] border border-border bg-card p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target size={16} className="text-emerald-600" />
                  <span className="text-sm font-medium text-foreground">{t('activeBudget')}</span>
                </div>
                <ChevronRight size={16} className="text-muted-foreground" />
              </div>
              <p className="mb-1 text-xs text-muted-foreground">{language === 'am' ? activeBudget.nameAm : activeBudget.name}</p>
              <div className="mb-2 flex items-baseline gap-1">
                <span className="text-sm font-bold text-foreground">{formatCurrency(activeBudgetSpent)}</span>
                <span className="text-xs text-muted-foreground">/ {formatCurrency(activeBudget.amount)}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-muted">
                <div
                  className={`h-1.5 rounded-full transition-all ${activeBudgetSpent > activeBudget.amount ? 'bg-destructive' : (activeBudgetSpent / activeBudget.amount) > 0.75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min((activeBudgetSpent / activeBudget.amount) * 100, 100)}%` }}
                />
              </div>
            </div>
          </button>
        )}

        {inventory.length > 0 && (
          <button onClick={() => navigate('/inventory')} className="w-full text-left">
            <div className="rounded-[24px] border border-border bg-card p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package size={16} className="text-brand-purple" />
                  <span className="text-sm font-medium text-foreground">{t('inventory')}</span>
                </div>
                <ChevronRight size={16} className="text-muted-foreground" />
              </div>
              <div className="flex gap-2.5">
                <div className="flex-1 rounded-2xl bg-muted p-2">
                  <p className="text-[10px] text-muted-foreground">{t('totalProducts')}</p>
                  <p className="text-sm font-semibold text-foreground">{inventory.length}</p>
                </div>
                <div className={`flex-1 rounded-2xl p-2 ${lowStockItems.length > 0 ? 'bg-danger-soft' : 'bg-success-soft'}`}>
                  <p className="text-[10px] text-muted-foreground">{t('lowStock')}</p>
                  <p className={`text-sm font-semibold ${lowStockItems.length > 0 ? 'text-danger-foreground' : 'text-success-foreground'}`}>{lowStockItems.length}</p>
                </div>
              </div>
            </div>
          </button>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary">{t('recentTransactions')}</h2>
            <button onClick={() => navigate('/transactions')} className="flex items-center gap-1 text-xs text-accent">
              {t('viewAll')} <ChevronRight size={13} />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-3xl border border-border bg-card py-8 text-center">
              <p className="mb-2 text-4xl">📊</p>
              <p className="text-sm text-muted-foreground">{t('noTransactions')}</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[24px] border border-border bg-card">
              {recentTransactions.map((tx, index) => (
                <div key={tx.id} className={`flex items-center gap-3 p-3 ${index < recentTransactions.length - 1 ? 'border-b border-border' : ''}`}>
                  <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${tx.type === 'income' ? 'bg-success-soft' : tx.type === 'expense' ? 'bg-danger-soft' : 'bg-brand-soft'}`}>
                    {tx.type === 'income' ? <ArrowUpRight size={16} className="text-success-foreground" /> : tx.type === 'expense' ? <ArrowDownRight size={16} className="text-danger-foreground" /> : <ArrowLeftRight size={16} className="text-brand-foreground" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{getCategoryName(tx.categoryId)}</p>
                    <p className="truncate text-xs text-muted-foreground">{tx.note || getWalletName(tx.walletId)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${tx.type === 'income' ? 'text-success-foreground' : tx.type === 'expense' ? 'text-danger-foreground' : 'text-brand-foreground'}`}>
                      {tx.type === 'income' ? '+' : '-'}{hideBalance ? '••••' : formatCurrency(tx.amount)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">{getWalletName(tx.walletId)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={showNotifications} onOpenChange={setShowNotifications}>
        <DialogContent className="max-w-[360px] rounded-3xl">
          <DialogHeader className="flex flex-row items-center justify-between">
            <DialogTitle>{t('notifications')}</DialogTitle>
            {notifications.length > 0 && (
              <button onClick={markAllAsRead} className="text-xs font-medium text-accent">
                {t('markAllRead')}
              </button>
            )}
          </DialogHeader>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                {t('noNotifications')}
              </div>
            ) : notifications.map((notification) => (
              <button
                key={notification.id}
                onClick={() => markAsRead(notification.id)}
                className={`w-full rounded-2xl border p-3 text-left ${notification.readStatus ? 'border-border bg-card' : 'border-accent/30 bg-accent/5'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{notification.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{notification.message}</p>
                  </div>
                  {!notification.readStatus && <span className="mt-1 h-2.5 w-2.5 rounded-full bg-accent" />}
                </div>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  className,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  className: string;
}) {
  return (
    <div className={`rounded-2xl p-2.5 ${className}`}>
      <div className="mb-1.5 flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-background/60">
          {icon}
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="text-base font-semibold tracking-tight">{value}</p>
    </div>
  );
}
