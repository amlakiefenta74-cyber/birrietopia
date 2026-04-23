import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, Target, AlertCircle, Pencil, Trash2, ChevronLeft, Home, ChevronDown, TrendingUp } from 'lucide-react';
import { useApp, BudgetEntry, BudgetCategoryAllocation, BudgetPeriod, defaultCategories } from '@/context/AppContext';

export default function BudgetPage() {
  const {
    t, budgets, addBudget, editBudget, deleteBudget, formatCurrency, language,
    totalExpense, transactions, getBudgetSpentByCategory, getActiveBudget, categories
  } = useApp();
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<BudgetEntry | null>(null);
  const [form, setForm] = useState({
    name: '', nameAm: '', amount: '', category: 'general',
    period: 'monthly' as BudgetPeriod,
    startDate: new Date().toISOString().split('T')[0],
    endDate: (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString().split('T')[0]; })(),
    categoryAllocations: [] as BudgetCategoryAllocation[],
  });
  const [showCategoryBudget, setShowCategoryBudget] = useState(false);

  const expenseCategories = defaultCategories.filter(c => c.type === 'expense');

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const activeBudget = getActiveBudget();

  // Calculate actual spent for active budget
  const activeBudgetSpent = useMemo(() => {
    if (!activeBudget) return 0;
    return transactions
      .filter(tx => tx.type === 'expense' && tx.date >= activeBudget.startDate && tx.date <= activeBudget.endDate)
      .reduce((sum, tx) => sum + tx.amount, 0);
  }, [activeBudget, transactions]);

  const overBudget = activeBudget ? activeBudgetSpent > activeBudget.amount : totalExpense > totalBudget && totalBudget > 0;
  const budgetUsed = activeBudget
    ? activeBudget.amount > 0 ? Math.min((activeBudgetSpent / activeBudget.amount) * 100, 100) : 0
    : totalBudget > 0 ? Math.min((totalExpense / totalBudget) * 100, 100) : 0;

  // Budget Insights - top spending category
  const topSpendingCategory = useMemo(() => {
    if (!activeBudget) return null;
    const categorySpending: Record<string, number> = {};
    transactions
      .filter(tx => tx.type === 'expense' && tx.date >= activeBudget.startDate && tx.date <= activeBudget.endDate)
      .forEach(tx => {
        // Find parent category
        for (const cat of defaultCategories) {
          if (cat.id === tx.categoryId || cat.subcategories.some(sc => sc.id === tx.categoryId)) {
            categorySpending[cat.id] = (categorySpending[cat.id] || 0) + tx.amount;
            break;
          }
        }
      });
    const entries = Object.entries(categorySpending);
    if (entries.length === 0) return null;
    const [catId, amount] = entries.sort((a, b) => b[1] - a[1])[0];
    const cat = defaultCategories.find(c => c.id === catId);
    return cat ? { name: language === 'am' ? cat.nameAm : cat.name, icon: cat.icon, amount } : null;
  }, [activeBudget, transactions, language]);

  const handleAdd = () => {
    if (!form.name || !form.amount) return;
    addBudget({
      name: form.name, nameAm: form.nameAm || form.name,
      amount: Number(form.amount), category: form.category,
      period: form.period, startDate: form.startDate, endDate: form.endDate,
      categoryAllocations: form.categoryAllocations,
    });
    resetForm();
    setShowAdd(false);
  };

  const handleEdit = () => {
    if (!editing || !form.name || !form.amount) return;
    editBudget(editing.id, {
      name: form.name, nameAm: form.nameAm || form.name,
      amount: Number(form.amount), category: form.category,
      period: form.period, startDate: form.startDate, endDate: form.endDate,
      categoryAllocations: form.categoryAllocations,
    });
    resetForm();
    setEditing(null);
  };

  const startEdit = (b: BudgetEntry) => {
    setEditing(b);
    setForm({
      name: b.name, nameAm: b.nameAm, amount: String(b.amount), category: b.category,
      period: b.period || 'monthly', startDate: b.startDate || new Date().toISOString().split('T')[0],
      endDate: b.endDate || (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString().split('T')[0]; })(),
      categoryAllocations: b.categoryAllocations || [],
    });
  };

  const resetForm = () => {
    const now = new Date();
    const end = new Date(); end.setMonth(end.getMonth() + 1);
    setForm({
      name: '', nameAm: '', amount: '', category: 'general',
      period: 'monthly', startDate: now.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0], categoryAllocations: [],
    });
    setShowCategoryBudget(false);
  };

  const updatePeriod = (period: BudgetPeriod) => {
    const start = new Date();
    const end = new Date();
    if (period === 'weekly') { end.setDate(end.getDate() + 7); }
    else if (period === 'monthly') { end.setMonth(end.getMonth() + 1); }
    setForm(f => ({ ...f, period, startDate: start.toISOString().split('T')[0], endDate: end.toISOString().split('T')[0] }));
  };

  const updateCategoryAllocation = (categoryId: string, amount: number) => {
    setForm(f => {
      const existing = f.categoryAllocations.filter(a => a.categoryId !== categoryId);
      if (amount > 0) existing.push({ categoryId, amount });
      return { ...f, categoryAllocations: existing };
    });
  };

  const totalAllocated = form.categoryAllocations.reduce((s, a) => s + a.amount, 0);

  return (
    <div className="pb-4">
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 pt-12 pb-5 px-4 relative overflow-hidden bg-primary">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
        {/* Navigation */}
        <div className="flex items-center gap-3 mb-3 relative z-10">
          <button onClick={() => navigate(-1)} className="w-8 h-8 rounded-full bg-primary-foreground/15 flex items-center justify-center">
            <ChevronLeft size={18} className="text-primary-foreground" />
          </button>
          <h1 className="text-primary-foreground text-xl font-semibold flex-1">{t('budgetManagement')}</h1>
          <button onClick={() => navigate('/')} className="w-8 h-8 rounded-full bg-primary-foreground/15 flex items-center justify-center">
            <Home size={16} className="text-primary-foreground" />
          </button>
        </div>
        <p className="text-emerald-300 text-xs mb-4 relative z-10">{t('monthlyBudgetPlan')}</p>

        <div className="flex items-center justify-end mb-3 relative z-10">
          <button onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary-foreground/15 rounded-xl text-primary-foreground text-sm">
            <Plus size={14} /> {t('addBudget')}
          </button>
        </div>

        {/* Overall Budget */}
        <div className="bg-primary-foreground/10 rounded-2xl p-4 relative z-10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-primary-foreground/70 text-xs">
              {activeBudget ? (language === 'am' ? activeBudget.nameAm : activeBudget.name) : t('monthlyBudget')}
            </span>
            {overBudget && (
              <span className="flex items-center gap-1 text-[10px] text-red-300 font-medium bg-red-500/30 px-2 py-0.5 rounded-full">
                <AlertCircle size={10} /> {t('overBudget')}
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-primary-foreground text-2xl font-bold">
              {formatCurrency(activeBudget ? activeBudgetSpent : totalExpense)}
            </span>
            <span className="text-primary-foreground/60 text-sm">
              / {formatCurrency(activeBudget ? activeBudget.amount : totalBudget)}
            </span>
          </div>
          <div className="w-full bg-primary-foreground/20 rounded-full h-2.5 mb-1.5">
            <div className={`h-2.5 rounded-full transition-all ${overBudget ? 'bg-red-400' : budgetUsed > 75 ? 'bg-amber-400' : 'bg-emerald-400'}`}
              style={{ width: `${budgetUsed}%` }} />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-primary-foreground/50 text-[11px]">
              {Math.round(budgetUsed)}% {t('used')}
            </p>
            <p className="text-primary-foreground/50 text-[11px]">
              {formatCurrency(Math.max(0, (activeBudget ? activeBudget.amount : totalBudget) - (activeBudget ? activeBudgetSpent : totalExpense)))} {t('remaining')}
            </p>
          </div>
        </div>
      </div>

      {/* Over Budget Alert */}
      {overBudget && (
        <div className="mx-4 mt-3 bg-red-50 dark:bg-red-900/20 rounded-2xl p-4 border border-red-200 dark:border-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-destructive" />
            <div>
              <p className="text-sm font-semibold text-red-700 dark:text-red-400">⚠ {t('overBudget')}</p>
              <p className="text-xs text-red-600 dark:text-red-500">{t('budgetExceeded')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Budget Insights */}
      {topSpendingCategory && (
        <div className="mx-4 mt-3 bg-card rounded-2xl p-4 border border-border shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={14} className="text-brand-amber" />
            <span className="text-xs font-semibold text-foreground">{t('budgetInsights')}</span>
          </div>
          <div className="flex items-center justify-between bg-muted rounded-xl p-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">{topSpendingCategory.icon}</span>
              <div>
                <p className="text-[10px] text-muted-foreground">{t('highestExpense')}</p>
                <p className="text-sm font-semibold text-foreground">{topSpendingCategory.name}</p>
              </div>
            </div>
            <p className="text-sm font-bold text-destructive">{formatCurrency(topSpendingCategory.amount)}</p>
          </div>
        </div>
      )}

      {/* Category Budget Breakdown for Active Budget */}
      {activeBudget && activeBudget.categoryAllocations && activeBudget.categoryAllocations.length > 0 && (
        <div className="mx-4 mt-3 bg-card rounded-2xl p-4 border border-border shadow-sm">
          <p className="text-xs font-semibold text-foreground mb-3">{t('categoryBudget')}</p>
          <div className="space-y-3">
            {activeBudget.categoryAllocations.map(alloc => {
              const cat = defaultCategories.find(c => c.id === alloc.categoryId);
              if (!cat) return null;
              const spent = getBudgetSpentByCategory(alloc.categoryId, activeBudget.startDate, activeBudget.endDate);
              const pct = alloc.amount > 0 ? Math.min((spent / alloc.amount) * 100, 100) : 0;
              const isOver = spent > alloc.amount;
              return (
                <div key={alloc.categoryId}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{cat.icon}</span>
                      <span className="text-xs font-medium text-foreground">{language === 'am' ? cat.nameAm : cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={isOver ? 'text-destructive font-semibold' : 'text-muted-foreground'}>{formatCurrency(spent)}</span>
                      <span className="text-muted-foreground">/ {formatCurrency(alloc.amount)}</span>
                    </div>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5">
                    <div className={`h-1.5 rounded-full transition-all ${isOver ? 'bg-destructive' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${pct}%` }} />
                  </div>
                  {isOver && (
                    <p className="text-[10px] text-destructive mt-0.5 font-medium flex items-center gap-1">
                      <AlertCircle size={9} /> {t('overBudget')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Budget Items */}
      <div className="px-4 mt-4 space-y-3">
        {budgets.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-2xl border border-border">
            <Target size={40} className="mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-sm">{t('noBudgets')}</p>
            <button onClick={() => setShowAdd(true)} className="mt-2 text-primary text-sm font-medium">
              + {t('addBudget')}
            </button>
          </div>
        ) : budgets.map(budget => {
          const spent = transactions
            .filter(tx => tx.type === 'expense' && tx.date >= (budget.startDate || '2000-01-01') && tx.date <= (budget.endDate || '2099-12-31'))
            .reduce((sum, tx) => sum + tx.amount, 0);
          const pct = budget.amount > 0 ? Math.min((spent / budget.amount) * 100, 100) : 0;
          const isOver = spent > budget.amount;
          const periodLabel = budget.period === 'weekly' ? t('weekly') : budget.period === 'monthly' ? t('monthly') : t('customRange');
          return (
            <div key={budget.id} className={`bg-card rounded-2xl p-4 border shadow-sm ${isOver ? 'border-red-200 dark:border-red-800' : 'border-border'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${isOver ? 'bg-destructive' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <span className="text-sm font-semibold text-foreground">{language === 'am' ? budget.nameAm : budget.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{periodLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => startEdit(budget)} className="p-1.5 rounded-lg bg-muted text-muted-foreground">
                    <Pencil size={12} />
                  </button>
                  <button onClick={() => deleteBudget(budget.id)} className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/30 text-destructive">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
              {/* Spent / Budget / Remaining */}
              <div className="grid grid-cols-3 gap-2 mb-2">
                <div className="text-center p-2 bg-muted rounded-lg">
                  <p className="text-[10px] text-muted-foreground">{t('spent')}</p>
                  <p className={`text-xs font-semibold ${isOver ? 'text-destructive' : 'text-foreground'}`}>{formatCurrency(Math.round(spent))}</p>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <p className="text-[10px] text-muted-foreground">{t('budgetManagement')}</p>
                  <p className="text-xs font-semibold text-foreground">{formatCurrency(budget.amount)}</p>
                </div>
                <div className="text-center p-2 bg-muted rounded-lg">
                  <p className="text-[10px] text-muted-foreground">{t('remaining')}</p>
                  <p className={`text-xs font-semibold ${isOver ? 'text-destructive' : 'text-emerald-600'}`}>
                    {formatCurrency(Math.max(0, budget.amount - spent))}
                  </p>
                </div>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5 mb-1">
                <div className={`h-1.5 rounded-full transition-all ${isOver ? 'bg-destructive' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[10px] text-muted-foreground text-right">{Math.round(pct)}% {t('used')}</p>
              {isOver && (
                <p className="text-[10px] text-destructive mt-1 font-medium flex items-center gap-1">
                  <AlertCircle size={10} /> {t('budgetExceeded')}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Add/Edit Sheet */}
      {(showAdd || editing) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => { setShowAdd(false); setEditing(null); resetForm(); }} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{editing ? t('editBudget') : t('addBudget')}</h3>
              <button onClick={() => { setShowAdd(false); setEditing(null); resetForm(); }}>
                <X size={20} className="text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
              {/* Budget Name */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('budgetName')}</label>
                <input placeholder={language === 'am' ? 'ለምሳሌ: ወርሃዊ ወጪ' : 'e.g. Monthly Expenses'} value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('budgetNameAm')}</label>
                <input placeholder="ለምሳሌ: ወርሃዊ ወጪ" value={form.nameAm}
                  onChange={e => setForm(f => ({ ...f, nameAm: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>

              {/* Amount */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('amount')}</label>
                <input type="number" placeholder="20,000" value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>

              {/* Period */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('budgetPeriod')}</label>
                <div className="flex gap-2 mt-1">
                  {(['weekly', 'monthly', 'custom'] as BudgetPeriod[]).map(p => (
                    <button key={p} onClick={() => updatePeriod(p)}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-medium transition-all ${
                        form.period === p ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}>
                      {p === 'weekly' ? t('weekly') : p === 'monthly' ? t('monthly') : t('customRange')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('startDate')}</label>
                  <input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
                    className="w-full mt-1 px-3 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('endDate')}</label>
                  <input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                    className="w-full mt-1 px-3 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
                </div>
              </div>

              {/* Category Budget Toggle */}
              <button onClick={() => setShowCategoryBudget(!showCategoryBudget)}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-muted border border-border">
                <div>
                  <p className="text-sm font-medium text-foreground">{t('categoryBudget')}</p>
                  <p className="text-[10px] text-muted-foreground">{t('setCategoryBudget')}</p>
                </div>
                <ChevronDown size={16} className={`text-muted-foreground transition-transform ${showCategoryBudget ? 'rotate-180' : ''}`} />
              </button>

              {showCategoryBudget && (
                <div className="space-y-2 p-3 bg-muted rounded-xl">
                  {expenseCategories.map(cat => {
                    const alloc = form.categoryAllocations.find(a => a.categoryId === cat.id);
                    return (
                      <div key={cat.id} className="flex items-center gap-3">
                        <span className="text-sm">{cat.icon}</span>
                        <span className="text-xs text-foreground flex-1">{language === 'am' ? cat.nameAm : cat.name}</span>
                        <input type="number" placeholder="0"
                          value={alloc?.amount || ''}
                          onChange={e => updateCategoryAllocation(cat.id, Number(e.target.value) || 0)}
                          className="w-24 px-3 py-2 rounded-lg bg-card border border-border text-xs outline-none text-right" />
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <span className="text-xs text-muted-foreground">{t('totalAllocated')}</span>
                    <span className={`text-xs font-semibold ${totalAllocated > Number(form.amount) ? 'text-destructive' : 'text-foreground'}`}>
                      {formatCurrency(totalAllocated)}
                    </span>
                  </div>
                  {Number(form.amount) > 0 && totalAllocated < Number(form.amount) && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">{t('unallocated')}</span>
                      <span className="text-xs font-semibold text-brand-amber">{formatCurrency(Number(form.amount) - totalAllocated)}</span>
                    </div>
                  )}
                </div>
              )}

              <button onClick={editing ? handleEdit : handleAdd}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-medium">
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
