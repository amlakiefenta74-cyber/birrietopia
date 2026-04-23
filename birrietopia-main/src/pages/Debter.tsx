import React, { useState, useMemo } from 'react';
import { Plus, ChevronRight, X, Check, AlertCircle, Clock, Pencil, Trash2, History, Target } from 'lucide-react';
import { useApp, Debt, DiftarPerson, GoalType } from '@/context/AppContext';
import { DestructiveActionDialog } from '@/components/DestructiveActionDialog';

type Tab = 'customers' | 'suppliers';

export default function Diftar() {
  const { t, diftarPeople, debts, wallets, goals, addDiftarPerson, editDiftarPerson, deleteDiftarPerson,
    addDebt, recordPayment, deleteDebt, addGoal, deleteGoal, formatCurrency, language, getWalletName, getOverdueDays } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>('customers');
  const [showAddPerson, setShowAddPerson] = useState(false);
  const [showAddDebt, setShowAddDebt] = useState(false);
  const [showPayment, setShowPayment] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState<string | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [editingPerson, setEditingPerson] = useState<DiftarPerson | null>(null);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [pendingDeletePersonId, setPendingDeletePersonId] = useState<string | null>(null);
  const [pendingDeleteDebtId, setPendingDeleteDebtId] = useState<string | null>(null);

  const [personForm, setPersonForm] = useState({ name: '', phone: '', type: 'customer' as 'customer' | 'supplier' });
  const [debtForm, setDebtForm] = useState({ personId: '', description: '', amount: '', dueDate: '' });
  const [paymentForm, setPaymentForm] = useState({ amount: '', note: '', date: new Date().toISOString().split('T')[0], walletId: '' });
  const [goalForm, setGoalForm] = useState({ name: '', type: 'collection' as GoalType, targetAmount: '', deadline: '' });

  const filteredPeople = diftarPeople.filter(p => p.type === (activeTab === 'customers' ? 'customer' : 'supplier'));

  const getPersonDebts = (personId: string) => debts.filter(d => d.personId === personId);
  const getPersonTotal = (personId: string) => {
    const pd = getPersonDebts(personId);
    const total = pd.reduce((s, d) => s + d.amount, 0);
    const paid = pd.reduce((s, d) => s + d.paidAmount, 0);
    return { total, paid, remaining: total - paid };
  };

  const totalReceivable = debts.filter(d => diftarPeople.find(p => p.id === d.personId)?.type === 'customer').reduce((s, d) => s + (d.amount - d.paidAmount), 0);
  const totalPayable = debts.filter(d => diftarPeople.find(p => p.id === d.personId)?.type === 'supplier').reduce((s, d) => s + (d.amount - d.paidAmount), 0);
  const netPosition = totalReceivable - totalPayable;

  const isOverdue = (debt: Debt) => debt.dueDate && new Date(debt.dueDate) < new Date() && debt.paidAmount < debt.amount;
  const isPaid = (debt: Debt) => debt.paidAmount >= debt.amount;

  const overdueCount = debts.filter(d => !!isOverdue(d)).length;

  // Get payment status for a person
  const getPersonStatus = (personId: string): { label: string; color: string; dot: string } => {
    const pd = getPersonDebts(personId);
    if (pd.length === 0) return { label: '', color: '', dot: '' };
    const allPaid = pd.every(d => d.paidAmount >= d.amount);
    if (allPaid) return { label: language === 'am' ? 'ተከፍሏል' : 'Paid', color: 'text-blue-600 bg-blue-50 dark:bg-blue-900/30', dot: '🔵' };
    const hasOverdue = pd.some(d => !!isOverdue(d));
    if (hasOverdue) return { label: language === 'am' ? 'ጊዜ ያለፈው' : 'Overdue', color: 'text-red-600 bg-red-50 dark:bg-red-900/30', dot: '🔴' };
    const hasPartial = pd.some(d => d.paidAmount > 0 && d.paidAmount < d.amount);
    if (hasPartial) return { label: language === 'am' ? 'ከፊል' : 'Partially Paid', color: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/30', dot: '🟡' };
    return { label: language === 'am' ? 'አልተከፈለም' : 'Unpaid', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30', dot: '🟢' };
  };

  // Active goal (show first non-completed)
  const activeGoal = useMemo(() => goals.find(g => g.currentAmount < g.targetAmount) || goals[0], [goals]);

  const handleAddPerson = () => {
    if (!personForm.name) return;
    addDiftarPerson({ ...personForm, type: activeTab === 'customers' ? 'customer' : 'supplier' });
    setPersonForm({ name: '', phone: '', type: 'customer' });
    setShowAddPerson(false);
  };

  const handleEditPerson = () => {
    if (!editingPerson || !personForm.name) return;
    editDiftarPerson(editingPerson.id, { name: personForm.name, phone: personForm.phone });
    setEditingPerson(null);
    setPersonForm({ name: '', phone: '', type: 'customer' });
  };

  const handleAddDebt = () => {
    if (!debtForm.personId || !debtForm.description || !debtForm.amount) return;
    addDebt({ personId: debtForm.personId, description: debtForm.description, amount: Number(debtForm.amount), paidAmount: 0, dueDate: debtForm.dueDate || undefined });
    setDebtForm({ personId: '', description: '', amount: '', dueDate: '' });
    setShowAddDebt(false);
  };

  const handleRecordPayment = (debtId: string) => {
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0 || !paymentForm.walletId) return;
    const debt = debts.find(d => d.id === debtId);
    const person = debt ? diftarPeople.find(p => p.id === debt.personId) : null;
    recordPayment(debtId, {
      amount: Number(paymentForm.amount),
      date: paymentForm.date,
      note: paymentForm.note,
      walletId: paymentForm.walletId,
    }, person?.type || 'customer');
    setPaymentForm({ amount: '', note: '', date: new Date().toISOString().split('T')[0], walletId: '' });
    setShowPayment(null);
  };

  const handleAddGoal = () => {
    if (!goalForm.name || !goalForm.targetAmount) return;
    addGoal({ name: goalForm.name, type: goalForm.type, targetAmount: Number(goalForm.targetAmount), deadline: goalForm.deadline || undefined });
    setGoalForm({ name: '', type: 'collection', targetAmount: '', deadline: '' });
    setShowGoalModal(false);
  };

  const startEditPerson = (person: DiftarPerson) => {
    setEditingPerson(person);
    setPersonForm({ name: person.name, phone: person.phone, type: person.type });
  };

  const goalTypeLabel = (type: GoalType) => {
    const labels: Record<GoalType, string> = {
      collection: language === 'am' ? 'ማሰባሰብ' : 'Collection',
      savings: language === 'am' ? 'ቁጠባ' : 'Savings',
      profit: language === 'am' ? 'ትርፍ' : 'Profit',
    };
    return labels[type];
  };

  const confirmDeletePerson = () => {
    if (!pendingDeletePersonId) return;
    deleteDiftarPerson(pendingDeletePersonId);
    if (selectedPerson === pendingDeletePersonId) {
      setSelectedPerson(null);
    }
    setPendingDeletePersonId(null);
  };

  const confirmDeleteDebt = () => {
    if (!pendingDeleteDebtId) return;
    deleteDebt(pendingDeleteDebtId);
    setPendingDeleteDebtId(null);
  };

  return (
    <div className="pb-4">
      {/* Header */}
      <div className="pt-12 pb-5 px-4 relative overflow-hidden bg-brand-amber-dark">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
        <div className="flex items-center justify-between mb-4 relative z-10">
          <div>
            <h1 className="text-primary-foreground text-xl font-semibold">{t('debter')}</h1>
            <p className="text-amber-300 text-xs">{t('digitalLedger')}</p>
          </div>
          <button onClick={() => setShowAddDebt(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary-foreground/15 rounded-xl text-primary-foreground text-sm">
            <Plus size={14} /> {t('addDebt')}
          </button>
        </div>

        {/* Summary Cards */}
        <div className="flex gap-2 relative z-10 mb-3">
          <div className="flex-1 bg-primary-foreground/10 rounded-xl p-3">
            <p className="text-emerald-300 text-[11px] mb-1">{t('totalReceivable')}</p>
            <p className="text-primary-foreground text-sm font-semibold">{formatCurrency(totalReceivable)}</p>
          </div>
          <div className="flex-1 bg-primary-foreground/10 rounded-xl p-3">
            <p className="text-red-300 text-[11px] mb-1">{t('totalPayable')}</p>
            <p className="text-primary-foreground text-sm font-semibold">{formatCurrency(totalPayable)}</p>
          </div>
        </div>
        <div className="flex gap-2 relative z-10">
          <div className="flex-1 bg-primary-foreground/10 rounded-xl p-2.5 flex items-center justify-between">
            <span className="text-primary-foreground/70 text-[11px]">{t('netDebtPosition')}</span>
            <span className={`text-sm font-semibold ${netPosition >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>
              {netPosition >= 0 ? '+' : '-'}{formatCurrency(Math.abs(netPosition))}
            </span>
          </div>
          {overdueCount > 0 && (
            <div className="bg-red-500/30 rounded-xl p-2.5 flex items-center gap-2">
              <AlertCircle size={14} className="text-red-300" />
              <span className="text-red-200 text-[11px] font-medium">{overdueCount} {t('overdue')}</span>
            </div>
          )}
        </div>
      </div>

      {/* Goal Card */}
      <div className="mx-4 mt-4">
        {activeGoal ? (
          <div className="bg-card rounded-2xl p-4 border border-border shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Target size={16} className="text-amber-600" />
                <span className="text-sm font-semibold text-foreground">{activeGoal.name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-medium">
                  {goalTypeLabel(activeGoal.type)}
                </span>
                <button onClick={() => deleteGoal(activeGoal.id)} className="text-muted-foreground hover:text-destructive">
                  <X size={14} />
                </button>
              </div>
            </div>
            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-lg font-bold text-foreground">{formatCurrency(Math.min(activeGoal.currentAmount, activeGoal.targetAmount))}</span>
              <span className="text-xs text-muted-foreground">/ {formatCurrency(activeGoal.targetAmount)}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2 mb-1.5">
              <div className={`h-2 rounded-full transition-all ${activeGoal.currentAmount >= activeGoal.targetAmount ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min((activeGoal.currentAmount / activeGoal.targetAmount) * 100, 100)}%` }} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">
                {Math.min(Math.round((activeGoal.currentAmount / activeGoal.targetAmount) * 100), 100)}% {activeGoal.currentAmount >= activeGoal.targetAmount ? `✅ ${t('completed')}` : t('inProgress')}
              </span>
              {activeGoal.deadline && (
                <span className="text-[10px] text-muted-foreground">{activeGoal.deadline}</span>
              )}
            </div>
            {goals.length > 1 && (
              <p className="text-[10px] text-muted-foreground mt-1.5">+{goals.length - 1} {t('moreGoals')}</p>
            )}
          </div>
        ) : (
          <button onClick={() => setShowGoalModal(true)}
            className="w-full py-3 rounded-2xl border-2 border-dashed border-amber-300 text-amber-600 text-sm font-medium flex items-center justify-center gap-2">
            <Target size={14} /> {t('setGoal')}
          </button>
        )}
        {activeGoal && (
          <button onClick={() => setShowGoalModal(true)}
            className="w-full mt-2 py-2 text-amber-600 text-xs font-medium">
            + {t('setGoal')}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="mx-4 mt-3 bg-card rounded-2xl p-1 flex shadow-sm border border-border">
        {(['customers', 'suppliers'] as Tab[]).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab ? 'bg-brand-amber-dark text-primary-foreground' : 'text-muted-foreground'
            }`}>
            {tab === 'customers' ? t('customers') : t('suppliers')}
          </button>
        ))}
      </div>

      {/* People list */}
      <div className="px-4 mt-3 space-y-3">
        {filteredPeople.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-2xl border border-border">
            <div className="text-4xl mb-3">📒</div>
             <p className="text-muted-foreground text-sm">{t('noPeopleYet')}</p>
            <button onClick={() => setShowAddPerson(true)} className="mt-2 text-amber-600 text-sm font-medium">
               + {t('addPersonShort')}
            </button>
          </div>
        ) : (
          filteredPeople.map(person => {
            const { total, paid, remaining } = getPersonTotal(person.id);
            const personDebts = getPersonDebts(person.id);
            const hasOverdue = personDebts.some(d => !!isOverdue(d));
            const isExpanded = selectedPerson === person.id;
            const status = getPersonStatus(person.id);

            return (
              <div key={person.id} className="bg-card rounded-2xl overflow-hidden border border-border shadow-sm">
                <button onClick={() => setSelectedPerson(isExpanded ? null : person.id)} className="w-full flex items-center gap-3 p-4">
                  <div className="w-11 h-11 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                    <span className="text-amber-700 dark:text-amber-400 font-semibold text-lg">{person.name.charAt(0)}</span>
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-foreground truncate">{person.name}</p>
                      {hasOverdue && <AlertCircle size={13} className="text-destructive flex-shrink-0" />}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-xs text-muted-foreground">{person.phone || t('noPhone')}</p>
                      {status.label && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${status.color}`}>
                          {status.dot} {status.label}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-sm font-semibold ${remaining > 0 ? (activeTab === 'customers' ? 'text-emerald-600' : 'text-red-600') : 'text-muted-foreground'}`}>
                      {formatCurrency(remaining)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {remaining <= 0 ? t('fullyPaid') : activeTab === 'customers' ? t('owes') : t('youOwe')}
                    </p>
                  </div>
                  <ChevronRight size={16} className={`text-muted-foreground transition-transform flex-shrink-0 ${isExpanded ? 'rotate-90' : ''}`} />
                </button>

                {isExpanded && (
                  <div className="border-t border-border px-4 pb-4">
                    {/* Person Summary */}
                    <div className="grid grid-cols-3 gap-2 py-3">
                      <div className="text-center p-2 bg-muted rounded-lg">
                        <p className="text-[10px] text-muted-foreground">{t('total')}</p>
                        <p className="text-xs font-semibold text-foreground">{formatCurrency(total)}</p>
                      </div>
                      <div className="text-center p-2 bg-muted rounded-lg">
                        <p className="text-[10px] text-muted-foreground">{t('paid')}</p>
                        <p className="text-xs font-semibold text-emerald-600">{formatCurrency(paid)}</p>
                      </div>
                      <div className="text-center p-2 bg-muted rounded-lg">
                        <p className="text-[10px] text-muted-foreground">{t('remaining')}</p>
                        <p className="text-xs font-semibold text-amber-600">{formatCurrency(remaining)}</p>
                      </div>
                    </div>

                    {/* Person Actions */}
                    <div className="flex items-center justify-between py-2">
                      <span className="text-xs font-semibold text-muted-foreground uppercase">{t('debts')}</span>
                      <div className="flex items-center gap-2">
                        <button onClick={() => startEditPerson(person)}
                          className="flex items-center gap-1 text-xs text-blue-600 font-medium">
                          <Pencil size={11} /> {t('edit')}
                        </button>
                        <button onClick={() => setPendingDeletePersonId(person.id)}
                          className="flex items-center gap-1 text-xs text-destructive font-medium">
                          <Trash2 size={11} /> {t('delete')}
                        </button>
                        <button onClick={() => { setDebtForm(prev => ({ ...prev, personId: person.id })); setShowAddDebt(true); }}
                          className="flex items-center gap-1 text-xs text-amber-600 font-medium">
                          <Plus size={12} /> {t('addDebt')}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {personDebts.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-3">{t('noDebts')}</p>
                      ) : personDebts.map(debt => {
                        const overdue = !!isOverdue(debt);
                        const overdueDays = getOverdueDays(debt);
                        const paid = isPaid(debt);
                        const progress = debt.amount > 0 ? (debt.paidAmount / debt.amount) * 100 : 0;
                        const maxPayable = debt.amount - debt.paidAmount;

                        return (
                          <div key={debt.id} className={`rounded-xl p-3 border ${overdue ? 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20' : paid ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-900/20' : 'border-border bg-muted'}`}>
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-sm font-medium text-foreground">{debt.description}</p>
                              <div className="flex items-center gap-1">
                                {paid && <Check size={14} className="text-emerald-600" />}
                                {overdue && (
                                  <span className="flex items-center gap-1 text-[10px] text-destructive font-medium bg-red-100 dark:bg-red-900/40 px-1.5 py-0.5 rounded-full">
                                    <Clock size={10} />
                                    {overdueDays} {t('days')}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                              <span>{t('paid')}: {formatCurrency(debt.paidAmount)} / {formatCurrency(debt.amount)}</span>
                              {debt.dueDate && (
                                <span className={overdue ? 'text-destructive font-medium' : ''}>
                                  {overdue ? `${t('overdueBy')} ${overdueDays} ${t('days')}` : `${t('dueDate')}: ${debt.dueDate}`}
                                </span>
                              )}
                            </div>
                            <div className="w-full bg-border rounded-full h-1.5 mb-2">
                              <div className={`h-1.5 rounded-full ${paid ? 'bg-emerald-500' : overdue ? 'bg-destructive' : 'bg-amber-500'}`}
                                style={{ width: `${Math.min(progress, 100)}%` }} />
                            </div>
                            {!paid && (
                              <p className="text-xs text-muted-foreground mb-2">
                                {t('remaining')}: <span className="font-semibold text-foreground">{formatCurrency(maxPayable)}</span>
                              </p>
                            )}
                            <div className="flex gap-2">
                              {!paid && (
                                <button onClick={() => { setShowPayment(debt.id); setPaymentForm(p => ({ ...p, amount: '', walletId: wallets[0]?.id || '' })); }}
                                  className="flex-1 py-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-medium">
                                  {t('recordPayment')}
                                </button>
                              )}
                              {debt.payments.length > 0 && (
                                <button onClick={() => setShowHistory(showHistory === debt.id ? null : debt.id)}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-medium">
                                  <History size={11} /> {debt.payments.length}
                                </button>
                              )}
                              {!paid && (
                                <button onClick={() => setPendingDeleteDebtId(debt.id)}
                                  className="px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-medium">
                                  {t('delete')}
                                </button>
                              )}
                            </div>

                            {/* Payment History */}
                            {showHistory === debt.id && debt.payments.length > 0 && (
                              <div className="mt-3 p-3 bg-card rounded-xl border border-border">
                                <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase">{t('paymentHistory')}</p>
                                <div className="space-y-2">
                                  {debt.payments.map(payment => (
                                    <div key={payment.id} className="flex items-center justify-between text-xs">
                                      <div>
                                        <span className="text-foreground font-medium">{formatCurrency(payment.amount)}</span>
                                        {payment.walletId && (
                                          <span className="text-muted-foreground ml-1.5">→ {getWalletName(payment.walletId)}</span>
                                        )}
                                      </div>
                                      <div className="text-right">
                                        <span className="text-muted-foreground">{payment.date}</span>
                                        {payment.note && <p className="text-muted-foreground text-[10px]">{payment.note}</p>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Payment Form */}
                            {showPayment === debt.id && (
                              <div className="mt-3 p-3 bg-card rounded-xl border border-border space-y-2">
                                 <input type="number" placeholder={t('amount')}
                                  max={maxPayable} value={paymentForm.amount}
                                  onChange={e => {
                                    const val = Math.min(Number(e.target.value), maxPayable);
                                    setPaymentForm(p => ({ ...p, amount: val > 0 ? String(val) : e.target.value }));
                                  }}
                                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm outline-none" />
                                <p className="text-[10px] text-muted-foreground">
                                  {t('max')}: {formatCurrency(maxPayable)}
                                </p>
                                <select value={paymentForm.walletId}
                                  onChange={e => setPaymentForm(p => ({ ...p, walletId: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm outline-none">
                                  <option value="">{t('selectWallet')}</option>
                                  {wallets.map(w => (
                                    <option key={w.id} value={w.id}>
                                      {language === 'am' ? w.nameAm : w.name} ({formatCurrency(w.balance)})
                                    </option>
                                  ))}
                                </select>
                                <input type="text" placeholder={t('note')} value={paymentForm.note}
                                  onChange={e => setPaymentForm(p => ({ ...p, note: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm outline-none" />
                                <input type="date" value={paymentForm.date}
                                  onChange={e => setPaymentForm(p => ({ ...p, date: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-lg bg-muted border border-border text-sm outline-none" />
                                <div className="flex gap-2">
                                  <button onClick={() => setShowPayment(null)} className="flex-1 py-2 rounded-lg border border-border text-muted-foreground text-xs">{t('cancel')}</button>
                                  <button onClick={() => handleRecordPayment(debt.id)}
                                    className="flex-1 py-2 rounded-lg bg-brand-amber-dark text-primary-foreground text-xs font-medium">
                                    {t('save')}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        <button onClick={() => setShowAddPerson(true)}
          className="w-full py-3 rounded-2xl border-2 border-dashed border-amber-300 text-amber-600 text-sm font-medium">
          + {t('addPerson')}
        </button>
      </div>

      {/* Add/Edit Person Sheet */}
      {(showAddPerson || editingPerson) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => { setShowAddPerson(false); setEditingPerson(null); setPersonForm({ name: '', phone: '', type: 'customer' }); }} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{editingPerson ? t('editPerson') : t('addPerson')}</h3>
              <button onClick={() => { setShowAddPerson(false); setEditingPerson(null); setPersonForm({ name: '', phone: '', type: 'customer' }); }}>
                <X size={20} className="text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
               <input placeholder={t('name')} value={personForm.name}
                 onChange={e => setPersonForm(p => ({ ...p, name: e.target.value }))}
                 className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
               <input placeholder={`${t('phone')} (${t('optional')})`} value={personForm.phone}
                 onChange={e => setPersonForm(p => ({ ...p, phone: e.target.value }))}
                 className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              <button onClick={editingPerson ? handleEditPerson : handleAddPerson}
                className="w-full py-3 rounded-xl bg-brand-amber-dark text-primary-foreground font-medium">
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Debt Sheet */}
      {showAddDebt && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowAddDebt(false)} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{t('addDebt')}</h3>
              <button onClick={() => setShowAddDebt(false)}><X size={20} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              {!debtForm.personId && (
                <select value={debtForm.personId} onChange={e => setDebtForm(p => ({ ...p, personId: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none">
                  <option value="">{t('selectPerson')}</option>
                  {diftarPeople.map(p => <option key={p.id} value={p.id}>{p.name} ({p.type === 'customer' ? t('customer') : t('supplier')})</option>)}
                </select>
              )}
               <input placeholder={t('description')} value={debtForm.description}
                 onChange={e => setDebtForm(p => ({ ...p, description: e.target.value }))}
                 className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
               <input type="number" placeholder={t('amount')} value={debtForm.amount}
                onChange={e => setDebtForm(p => ({ ...p, amount: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              <div>
                <label className="text-xs text-muted-foreground">{t('dueDate')} ({t('optional')})</label>
                <input type="date" value={debtForm.dueDate} onChange={e => setDebtForm(p => ({ ...p, dueDate: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>
              <button onClick={handleAddDebt}
                className="w-full py-3 rounded-xl bg-brand-amber-dark text-primary-foreground font-medium">
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Goal Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowGoalModal(false)} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{t('setGoal')}</h3>
              <button onClick={() => setShowGoalModal(false)}><X size={20} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <input placeholder={t('goalName')} value={goalForm.name}
                onChange={e => setGoalForm(p => ({ ...p, name: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{t('goalType')}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['collection', 'savings', 'profit'] as GoalType[]).map(type => (
                    <button key={type} onClick={() => setGoalForm(p => ({ ...p, type }))}
                      className={`py-2.5 rounded-xl text-xs font-medium transition-all ${
                        goalForm.type === type ? 'bg-brand-amber-dark text-primary-foreground' : 'bg-muted border border-border text-muted-foreground'
                      }`}>
                      {goalTypeLabel(type)}
                    </button>
                  ))}
                </div>
              </div>
              <input type="number" placeholder={t('goalAmount')} value={goalForm.targetAmount}
                onChange={e => setGoalForm(p => ({ ...p, targetAmount: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              <div>
                <label className="text-xs text-muted-foreground">{t('goalDeadline')} ({t('optional')})</label>
                <input type="date" value={goalForm.deadline} onChange={e => setGoalForm(p => ({ ...p, deadline: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>
              <button onClick={handleAddGoal}
                className="w-full py-3 rounded-xl bg-brand-amber-dark text-primary-foreground font-medium">
                {t('save')}
              </button>
            </div>
          </div>
        </div>
      )}

      <DestructiveActionDialog
        open={pendingDeletePersonId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeletePersonId(null); }}
        title={t('deleteWarningTitle')}
        description={t('deleteWarningMessage')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDeletePerson}
      />

      <DestructiveActionDialog
        open={pendingDeleteDebtId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteDebtId(null); }}
        title={t('deleteWarningTitle')}
        description={t('deleteWarningMessage')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDeleteDebt}
      />
    </div>
  );
}
