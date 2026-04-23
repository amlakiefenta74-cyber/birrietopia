import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronDown, Calendar, Check, X } from 'lucide-react';
import { useApp, defaultCategories } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { canUserCreateTransaction } from '@/services/transactionService';
import { useToast } from '@/hooks/use-toast';

type TxType = 'income' | 'expense' | 'transfer';

export default function AddTransaction() {
  const { t, wallets, transactions, addTransaction, editTransaction, getTransaction, language } = useApp();
  const { hasPermission, user } = useAuth();
  const { canUseFeature, isWithinLimit } = useSubscription();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { id: editId } = useParams<{ id: string }>();

  const isEditing = !!editId;
  const existingTx = editId ? getTransaction(editId) : undefined;

  const initialType = existingTx?.type ?? (searchParams.get('type') as TxType) ?? 'income';
  const [type, setType] = useState<TxType>(initialType);
  const [amount, setAmount] = useState(existingTx ? String(existingTx.amount) : '');
  const [categoryId, setCategoryId] = useState(existingTx?.categoryId ?? '');
  const [walletId, setWalletId] = useState(existingTx?.walletId ?? wallets[0]?.id ?? '');
  const [toWalletId, setToWalletId] = useState(existingTx?.toWalletId ?? wallets[1]?.id ?? '');
  const [date, setDate] = useState(existingTx?.date ?? new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState(existingTx?.note ?? '');
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [showWalletSheet, setShowWalletSheet] = useState(false);
  const [showToWalletSheet, setShowToWalletSheet] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (existingTx) {
      setType(existingTx.type);
      setAmount(String(existingTx.amount));
      setCategoryId(existingTx.categoryId);
      setWalletId(existingTx.walletId);
      setToWalletId(existingTx.toWalletId ?? wallets[1]?.id ?? '');
      setDate(existingTx.date);
      setNote(existingTx.note);
    }
  }, [existingTx, wallets]);

  const relevantCategories = defaultCategories.filter(c => type === 'transfer' ? false : c.type === type);

  const selectedCategory = (() => {
    for (const cat of defaultCategories) {
      if (cat.id === categoryId) return `${cat.icon} ${language === 'am' ? cat.nameAm : cat.name}`;
      const sub = cat.subcategories.find(s => s.id === categoryId);
      if (sub) return `${cat.icon} ${language === 'am' ? cat.nameAm : cat.name} › ${language === 'am' ? sub.nameAm : sub.name}`;
    }
    return null;
  })();

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) errs.amount = t('validAmount');
    if (type !== 'transfer' && !categoryId) errs.category = t('selectCategoryError');
    if (!walletId) errs.wallet = t('selectWalletError');
    if (type === 'transfer' && walletId === toWalletId) errs.toWallet = t('differentWallet');
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;

    if (!isEditing) {
      const access = canUserCreateTransaction({
        role: user?.role ?? 'owner',
        hasPermission,
        canUseFeature,
        isWithinLimit,
      }, transactions.length);

      if (!access.allowed) {
        toast({
          variant: 'destructive',
          title: t('accessRestricted'),
          description: t(access.reasonKey ?? 'transactionCreateDenied'),
        });
        return;
      }
    }

    const txData = {
      type, amount: Number(amount),
      categoryId: type === 'transfer' ? 'transfer' : categoryId,
      walletId, toWalletId: type === 'transfer' ? toWalletId : undefined,
      date, note,
    };
    if (isEditing && editId) {
      editTransaction(editId, txData);
    } else {
      addTransaction(txData);
    }
    navigate(-1);
  };

  const typeConfig = {
    income: { label: t('income'), color: '#16A34A', bg: '#F0FDF4', textClass: 'text-emerald-600 dark:text-emerald-300' },
    expense: { label: t('expense'), color: '#EF4444', bg: '#FFF5F5', textClass: 'text-red-500 dark:text-red-300' },
    transfer: { label: t('transfer'), color: '#7C3AED', bg: '#FAF5FF', textClass: 'text-violet-600 dark:text-violet-300' },
  };
  const current = typeConfig[type];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="pt-12 pb-6 px-4" style={{ background: `linear-gradient(180deg, ${current.bg} 0%, rgba(255,255,255,0) 100%)` }}>
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-full bg-card/80 flex items-center justify-center shadow-sm">
            <ChevronLeft size={20} className="text-foreground" />
          </button>
          <h1 className={`text-xl font-semibold ${current.textClass}`}>
            {isEditing ? t('editTransaction') : t('addTransaction')}
          </h1>
        </div>

        {!isEditing && (
          <div className="bg-card/75 dark:bg-card border border-border dark:border-white/10 backdrop-blur-sm rounded-2xl p-1 flex gap-1 mb-6 shadow-sm">
            {(['income', 'expense', 'transfer'] as TxType[]).map(tp => (
              <button key={tp} onClick={() => { setType(tp); setCategoryId(''); }}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all border ${
                  type === tp
                    ? 'text-white border-transparent shadow-sm'
                    : 'text-muted-foreground dark:text-slate-300 border-transparent dark:border-white/5 dark:bg-white/[0.04]'
                }`}
                style={type === tp
                  ? { backgroundColor: typeConfig[tp].color, color: 'white' }
                  : undefined}>
                {typeConfig[tp].label}
              </button>
            ))}
          </div>
        )}

        <div className="text-center mb-2">
          <p className="text-xs text-muted-foreground mb-1">{t('amount')}</p>
          <div className="flex items-center justify-center gap-2">
            <span className={`text-2xl font-light ${current.textClass}`}>ETB</span>
            <input type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}
              className={`text-5xl font-semibold bg-transparent outline-none text-center w-48 ${current.textClass}`} />
          </div>
          {errors.amount && <p className="text-destructive text-xs mt-1">{errors.amount}</p>}
        </div>
      </div>

      <div className="flex-1 bg-card rounded-t-3xl px-4 pt-5 pb-8">
        <div className="space-y-3">
          {type !== 'transfer' && (
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('category')}</label>
              <button onClick={() => setShowCategorySheet(true)}
                className={`w-full mt-1 flex items-center justify-between p-3.5 rounded-xl border bg-muted ${errors.category ? 'border-destructive' : 'border-border'}`}>
                <span className={selectedCategory ? 'text-foreground text-sm' : 'text-muted-foreground text-sm'}>
                  {selectedCategory || t('selectCategory')}
                </span>
                <ChevronDown size={16} className="text-muted-foreground" />
              </button>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {type === 'transfer' ? t('fromWallet') : t('wallet')}
            </label>
            <button onClick={() => setShowWalletSheet(true)}
              className="w-full mt-1 flex items-center justify-between p-3.5 rounded-xl border border-border bg-muted">
              <span className="text-foreground text-sm">
                {wallets.find(w => w.id === walletId) ? (language === 'am' ? wallets.find(w => w.id === walletId)!.nameAm : wallets.find(w => w.id === walletId)!.name) : t('selectWallet')}
              </span>
              <ChevronDown size={16} className="text-muted-foreground" />
            </button>
          </div>

          {type === 'transfer' && (
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('toWallet')}</label>
              <button onClick={() => setShowToWalletSheet(true)}
                className={`w-full mt-1 flex items-center justify-between p-3.5 rounded-xl border bg-muted ${errors.toWallet ? 'border-destructive' : 'border-border'}`}>
                <span className="text-foreground text-sm">
                  {wallets.find(w => w.id === toWalletId) ? (language === 'am' ? wallets.find(w => w.id === toWalletId)!.nameAm : wallets.find(w => w.id === toWalletId)!.name) : t('selectWallet')}
                </span>
                <ChevronDown size={16} className="text-muted-foreground" />
              </button>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('date')}</label>
            <div className="relative mt-1">
              <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                className="w-full pl-9 pr-4 py-3.5 rounded-xl border border-border bg-muted text-foreground text-sm outline-none" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('note')}</label>
            <textarea value={note} onChange={e => setNote(e.target.value)}
              placeholder={t('addNotePlaceholder')}
              rows={2} className="w-full mt-1 px-4 py-3 rounded-xl border border-border bg-muted text-foreground text-sm outline-none resize-none" />
          </div>
        </div>

        <button onClick={handleSave}
          className="w-full mt-5 py-4 rounded-2xl text-primary-foreground font-semibold transition-all active:scale-95"
          style={{ backgroundColor: current.color }}>
          {isEditing ? t('update') : t('save')}
        </button>
      </div>

      {showCategorySheet && (
        <BottomSheet title={t('category')} onClose={() => setShowCategorySheet(false)}>
          <div className="space-y-2">
            {relevantCategories.map(cat => (
              <div key={cat.id}>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted">
                  <span className="text-xl">{cat.icon}</span>
                  <span className="text-sm font-semibold text-foreground flex-1">{language === 'am' ? cat.nameAm : cat.name}</span>
                </div>
                {cat.subcategories.length > 0 ? (
                  <div className="ml-4 mt-1 space-y-1">
                    {cat.subcategories.map(sub => (
                      <button key={sub.id} onClick={() => { setCategoryId(sub.id); setShowCategorySheet(false); }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl text-sm transition-colors ${
                          categoryId === sub.id ? 'bg-accent/20 text-accent' : 'text-foreground hover:bg-muted'
                        }`}>
                        <span>{language === 'am' ? sub.nameAm : sub.name}</span>
                        {categoryId === sub.id && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button onClick={() => { setCategoryId(cat.id); setShowCategorySheet(false); }}
                    className={`w-full mt-1 ml-4 flex items-center justify-between p-3 rounded-xl text-sm ${
                      categoryId === cat.id ? 'bg-accent/20 text-accent' : 'text-foreground'
                    }`}>
                    <span>{language === 'am' ? cat.nameAm : cat.name}</span>
                    {categoryId === cat.id && <Check size={16} />}
                  </button>
                )}
              </div>
            ))}
          </div>
        </BottomSheet>
      )}

      {showWalletSheet && (
        <BottomSheet title={type === 'transfer' ? t('fromWallet') : t('wallet')} onClose={() => setShowWalletSheet(false)}>
          <div className="space-y-2">
            {wallets.map(w => (
              <button key={w.id} onClick={() => { setWalletId(w.id); setShowWalletSheet(false); }}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-colors ${
                  walletId === w.id ? 'bg-accent/20' : 'bg-muted'
                }`}>
                <span className="text-sm text-foreground">{language === 'am' ? w.nameAm : w.name}</span>
                {walletId === w.id && <Check size={16} className="text-accent" />}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}

      {showToWalletSheet && (
        <BottomSheet title={t('toWallet')} onClose={() => setShowToWalletSheet(false)}>
          <div className="space-y-2">
            {wallets.filter(w => w.id !== walletId).map(w => (
              <button key={w.id} onClick={() => { setToWalletId(w.id); setShowToWalletSheet(false); }}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-colors ${
                  toWalletId === w.id ? 'bg-accent/20' : 'bg-muted'
                }`}>
                <span className="text-sm text-foreground">{language === 'am' ? w.nameAm : w.name}</span>
                {toWalletId === w.id && <Check size={16} className="text-accent" />}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

function BottomSheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center isolate">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-[101] bg-card border border-border/80 rounded-t-3xl w-full max-w-[430px] p-5 pb-8 max-h-[75vh] overflow-y-auto overscroll-contain shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-foreground font-semibold">{title}</h3>
          <button onClick={onClose}><X size={20} className="text-muted-foreground" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
