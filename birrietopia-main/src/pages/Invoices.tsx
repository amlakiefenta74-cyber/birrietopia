import React, { useState, useMemo } from 'react';
import { Plus, ChevronRight, X, FileText, Check, Clock, AlertCircle, Send, Trash2 } from 'lucide-react';
import { useApp, Invoice } from '@/context/AppContext';
import PageHeader from '@/components/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { canUserCreateInvoice } from '@/services/invoiceService';
import { useToast } from '@/hooks/use-toast';
import { DestructiveActionDialog } from '@/components/DestructiveActionDialog';

export default function Invoices() {
  const { t, invoices, diftarPeople, wallets, addInvoice, markInvoicePaid, convertInvoiceToDebt, deleteInvoice, formatCurrency, language, formatDate } = useApp();
  const { hasPermission, user } = useAuth();
  const { canUseFeature, isWithinLimit } = useSubscription();
  const { toast } = useToast();
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState<'all' | 'draft' | 'sent' | 'paid' | 'overdue'>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [paymentWallets, setPaymentWallets] = useState<Record<string, string>>({});
  const [pendingDeleteInvoiceId, setPendingDeleteInvoiceId] = useState<string | null>(null);

  const [form, setForm] = useState({
    personId: '', items: [{ description: '', quantity: '1', unitPrice: '' }],
    dueDate: '', note: '',
  });
  const createAccess = canUserCreateInvoice({
    role: user?.role ?? 'owner',
    hasPermission,
    canUseFeature,
    isWithinLimit,
  });
  const canManageInvoices = hasPermission('invoices.manage') && canUseFeature('invoices');

  const filtered = useMemo(() => {
    const now = new Date();
    return invoices.filter(inv => {
      if (filter === 'all') return true;
      if (filter === 'overdue') return inv.status !== 'paid' && inv.dueDate && new Date(inv.dueDate) < now;
      return inv.status === filter;
    });
  }, [invoices, filter]);

  const totalOutstanding = invoices.filter(i => i.status !== 'paid').reduce((s, i) => s + i.totalAmount, 0);
  const totalCollected = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + i.totalAmount, 0);

  const addItem = () => setForm(f => ({ ...f, items: [...f.items, { description: '', quantity: '1', unitPrice: '' }] }));
  const removeItem = (idx: number) => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  const updateItem = (idx: number, field: string, value: string) => {
    setForm(f => ({ ...f, items: f.items.map((item, i) => i === idx ? { ...item, [field]: value } : item) }));
  };

  const formTotal = form.items.reduce((s, item) => s + (Number(item.quantity) * Number(item.unitPrice) || 0), 0);

  const handleAdd = () => {
    if (!createAccess.allowed) {
      toast({
        variant: 'destructive',
        title: t('accessRestricted'),
        description: t(createAccess.reasonKey ?? 'invoiceCreateDenied'),
      });
      return;
    }
    if (!form.personId || form.items.length === 0 || formTotal <= 0) return;
    addInvoice({
      personId: form.personId,
      items: form.items.map(i => ({ description: i.description, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) })),
      totalAmount: formTotal,
      dueDate: form.dueDate || undefined,
      note: form.note,
      status: 'sent',
    });
    setForm({ personId: '', items: [{ description: '', quantity: '1', unitPrice: '' }], dueDate: '', note: '' });
    setShowAdd(false);
  };

  const now = new Date();

  const getStatusColor = (inv: Invoice) => {
    if (inv.status === 'paid') return 'text-blue-600 bg-blue-50 dark:bg-blue-900/30';
    const isOverdueInv = inv.dueDate && new Date(inv.dueDate) < now;
    if (isOverdueInv) return 'text-red-600 bg-red-50 dark:bg-red-900/30';
    if (inv.status === 'sent') return 'text-amber-600 bg-amber-50 dark:bg-amber-900/30';
    return 'text-muted-foreground bg-muted';
  };

  const getStatusLabel = (inv: Invoice) => {
    if (inv.status === 'paid') return t('fullyPaid');
    if (inv.dueDate && new Date(inv.dueDate) < now) return t('overdue');
    if (inv.status === 'sent') return t('invoiceSent');
    return t('invoiceDraft');
  };

  const confirmDeleteInvoice = () => {
    if (!pendingDeleteInvoiceId) return;
    deleteInvoice(pendingDeleteInvoiceId);
    setSelectedInvoice(null);
    setPendingDeleteInvoiceId(null);
  };

  return (
    <div className="pb-4">
      <PageHeader
        title={t('invoices')}
        subtitle={t('invoiceManagement')}
        rightAction={
          canManageInvoices ? (
            <button onClick={() => setShowAdd(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-primary-foreground/15 rounded-xl text-primary-foreground text-sm">
              <Plus size={14} /> {t('createInvoice')}
            </button>
          ) : null
        }
      />
      <div className="px-4 mt-3">
        <div className="flex gap-2">
          <div className="flex-1 bg-muted rounded-xl p-3">
            <p className="text-muted-foreground text-[11px] mb-1">{t('outstanding')}</p>
            <p className="text-foreground text-sm font-semibold">{formatCurrency(totalOutstanding)}</p>
          </div>
          <div className="flex-1 bg-muted rounded-xl p-3">
            <p className="text-muted-foreground text-[11px] mb-1">{t('collected')}</p>
            <p className="text-foreground text-sm font-semibold">{formatCurrency(totalCollected)}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="px-4 mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {(['all', 'sent', 'paid', 'overdue'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
              filter === f ? 'bg-primary text-primary-foreground' : 'bg-card border border-border text-muted-foreground'
            }`}>
            {t(f === 'all' ? 'all' : f === 'sent' ? 'invoiceSent' : f === 'paid' ? 'fullyPaid' : 'overdue')}
          </button>
        ))}
      </div>

      {/* Invoice List */}
      <div className="px-4 mt-3 space-y-3">
        {filtered.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-2xl border border-border">
            <FileText size={40} className="mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-sm">{t('noInvoices')}</p>
          </div>
        ) : filtered.map(inv => {
          const person = diftarPeople.find(p => p.id === inv.personId);
          const isExpanded = selectedInvoice === inv.id;
          return (
            <div key={inv.id} className="bg-card rounded-2xl overflow-hidden border border-border shadow-sm">
              <button onClick={() => setSelectedInvoice(isExpanded ? null : inv.id)} className="w-full flex items-center gap-3 p-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <FileText size={18} className="text-primary" />
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{person?.name || t('unknown')}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground">{formatDate(inv.createdAt)}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${getStatusColor(inv)}`}>
                      {getStatusLabel(inv)}
                    </span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-foreground">{formatCurrency(inv.totalAmount)}</p>
                  <p className="text-[10px] text-muted-foreground">{inv.items.length} {t('items')}</p>
                </div>
                <ChevronRight size={16} className={`text-muted-foreground transition-transform flex-shrink-0 ${isExpanded ? 'rotate-90' : ''}`} />
              </button>

              {isExpanded && (
                <div className="border-t border-border px-4 pb-4 pt-3 space-y-3">
                  {/* Items */}
                  <div className="space-y-1.5">
                    {inv.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs bg-muted rounded-lg p-2">
                        <span className="text-foreground">{item.description}</span>
                        <span className="text-muted-foreground">{item.quantity} × {formatCurrency(item.unitPrice)}</span>
                      </div>
                    ))}
                  </div>
                  {inv.note && <p className="text-xs text-muted-foreground">{inv.note}</p>}
                  {inv.dueDate && (
                    <p className="text-xs text-muted-foreground">{t('dueDate')}: {formatDate(inv.dueDate)}</p>
                  )}
                   {/* Actions */}
                   <div className="flex gap-2">
                     {canManageInvoices && inv.status !== 'paid' && (
                       <>
                         <div className="flex-1 space-y-2">
                           <select
                             value={paymentWallets[inv.id] ?? ''}
                             onChange={(event) => setPaymentWallets((prev) => ({ ...prev, [inv.id]: event.target.value }))}
                             className="w-full rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground outline-none"
                           >
                             <option value="">{t('selectWallet')}</option>
                             {wallets.map((wallet) => (
                               <option key={wallet.id} value={wallet.id}>
                                 {language === 'am' ? wallet.nameAm : wallet.name}
                               </option>
                             ))}
                           </select>
                           <button
                             onClick={() => markInvoicePaid(inv.id, paymentWallets[inv.id] ?? '')}
                             disabled={!paymentWallets[inv.id]}
                             className="flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-100 py-2 text-xs font-medium text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-900/30 dark:text-emerald-400"
                           >
                             <Check size={12} /> {t('markPaid')}
                           </button>
                         </div>
                         <button onClick={() => convertInvoiceToDebt(inv.id)}
                           className="flex-1 py-2 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-xs font-medium flex items-center justify-center gap-1">
                           <Send size={12} /> {t('convertToDebt')}
                        </button>
                      </>
                    )}
                    <button onClick={() => setPendingDeleteInvoiceId(inv.id)}
                      className="px-3 py-2 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-xs font-medium">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Invoice Sheet */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowAdd(false)} />
          <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold">{t('createInvoice')}</h3>
              <button onClick={() => setShowAdd(false)}><X size={20} className="text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <select value={form.personId} onChange={e => setForm(f => ({ ...f, personId: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none">
                <option value="">{t('selectPerson')}</option>
                {diftarPeople.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground font-medium">{t('items')}</label>
                {form.items.map((item, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input placeholder={t('description')} value={item.description}
                      onChange={e => updateItem(idx, 'description', e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg bg-muted border border-border text-sm outline-none" />
                    <input type="number" placeholder={t('qty')} value={item.quantity}
                      onChange={e => updateItem(idx, 'quantity', e.target.value)}
                      className="w-14 px-2 py-2 rounded-lg bg-muted border border-border text-sm outline-none text-center" />
                    <input type="number" placeholder={t('price')} value={item.unitPrice}
                      onChange={e => updateItem(idx, 'unitPrice', e.target.value)}
                      className="w-24 px-2 py-2 rounded-lg bg-muted border border-border text-sm outline-none" />
                    {form.items.length > 1 && (
                      <button onClick={() => removeItem(idx)} className="text-destructive"><X size={16} /></button>
                    )}
                  </div>
                ))}
                <button onClick={addItem} className="text-xs text-primary font-medium">+ {t('addItem')}</button>
              </div>

              <div className="flex items-center justify-between bg-muted rounded-xl p-3">
                <span className="text-sm font-medium text-foreground">{t('total')}</span>
                <span className="text-sm font-bold text-foreground">{formatCurrency(formTotal)}</span>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">{t('dueDate')} ({t('optional')})</label>
                <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))}
                  className="w-full mt-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
              </div>

              <input placeholder={`${t('note')} (${t('optional')})`} value={form.note}
                onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />

              <button onClick={handleAdd}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-medium">
                {t('createInvoice')}
              </button>
            </div>
          </div>
        </div>
      )}

      <DestructiveActionDialog
        open={pendingDeleteInvoiceId !== null}
        onOpenChange={(open) => { if (!open) setPendingDeleteInvoiceId(null); }}
        title={t('deleteWarningTitle')}
        description={t('deleteInvoiceWarning')}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
        onConfirm={confirmDeleteInvoice}
      />
    </div>
  );
}
