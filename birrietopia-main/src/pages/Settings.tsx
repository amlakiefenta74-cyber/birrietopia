import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { User, Trash2, Plus, ChevronRight, Banknote, Smartphone, Building2, Wallet, Pencil, AlertTriangle, Crown, Shield, Cloud, Moon, Sun, RotateCcw, BriefcaseBusiness, ImagePlus, Store, Package2, Info, CircleHelp, Upload, Languages, MonitorSmartphone } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/use-toast';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { exportIndexedDbSnapshot, parseIndexedDbBackup, restoreIndexedDbSnapshot, uploadIndexedDbBackup } from '@/services/cloudBackupService';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { DestructiveActionDialog } from '@/components/DestructiveActionDialog';
import { getStorageUsage } from '@/lib/storage';
import { db } from '@/lib/db';

const walletIconOptions = [
  { key: 'banknote', Icon: Banknote, label: 'Cash' },
  { key: 'smartphone', Icon: Smartphone, label: 'Mobile' },
  { key: 'building2', Icon: Building2, label: 'Bank' },
];
const walletIcons: Record<string, React.ElementType> = { banknote: Banknote, smartphone: Smartphone, building2: Building2 };
const walletColors = ['#16A34A', '#2563EB', '#7C3AED', '#EF4444', '#F59E0B', '#0891B2', '#EC4899', '#84CC16'];
const businessTypeOptions = ['Retail', 'Wholesale', 'Service', 'Cafe', 'Pharmacy', 'Other'];
const currencyOptions = [
  { code: 'ETB', label: 'Ethiopian Birr' },
  { code: 'USD', label: 'US Dollar' },
  { code: 'Custom', label: 'Custom Currency' },
];

function formatStorageSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Settings() {
  const {
    settings,
    currentBusiness,
    updateSettings,
    setLanguage,
    toggleTheme,
    setCalendarType,
    switchBusiness,
    addBusiness,
    wallets,
    addWallet,
    editWallet,
    deleteWallet,
    formatCurrency,
    language,
    syncState,
    t,
  } = useApp();
  const { isStaff } = useAuth();
  const { isPro } = useSubscription();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [showAddBusiness, setShowAddBusiness] = useState(false);
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [pendingDeleteWalletId, setPendingDeleteWalletId] = useState<string | null>(null);
  const [pendingRestoreSnapshot, setPendingRestoreSnapshot] = useState<Awaited<ReturnType<typeof exportIndexedDbSnapshot>> | null>(null);
  const [walletForm, setWalletForm] = useState({ name: '', nameAm: '', balance: '', icon: 'banknote', color: '#16A34A' });
  const [businessForm, setBusinessForm] = useState({
    businessName: settings.businessName,
    ownerName: settings.ownerName,
    phoneNumber: settings.phoneNumber,
    address: settings.address,
    businessType: settings.businessType,
    currency: settings.currency,
    businessLogo: settings.businessLogo ?? '',
  });
  const [newBusinessForm, setNewBusinessForm] = useState({
    name: '',
    ownerName: '',
    phoneNumber: '',
    address: '',
    businessType: 'Retail',
    currency: settings.currency,
    logoDataUrl: '',
  });
  const [isUploadingCloudBackup, setIsUploadingCloudBackup] = useState(false);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const importBackupRef = useRef<HTMLInputElement | null>(null);
  const businessLogoRef = useRef<HTMLInputElement | null>(null);
  const newBusinessLogoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setBusinessForm({
      businessName: settings.businessName,
      ownerName: settings.ownerName,
      phoneNumber: settings.phoneNumber,
      address: settings.address,
      businessType: settings.businessType,
      currency: settings.currency,
      businessLogo: settings.businessLogo ?? '',
    });
    setNewBusinessForm((prev) => ({ ...prev, currency: settings.currency }));
  }, [settings]);

  const storageUsage = useMemo(() => getStorageUsage(), []);

  if (isStaff) {
    return <Navigate to="/" replace />;
  }

  const handleSaveBusiness = () => {
    updateSettings({
      businessName: businessForm.businessName.trim() || settings.businessName,
      ownerName: businessForm.ownerName.trim(),
      phoneNumber: businessForm.phoneNumber.trim(),
      address: businessForm.address.trim(),
      businessType: businessForm.businessType,
      currency: businessForm.currency,
      businessLogo: businessForm.businessLogo,
    });
    setActiveSection(null);
    toast({ title: t('save'), description: t('businessProfileSaved') });
  };

  const handleAddBusiness = () => {
    if (!newBusinessForm.name.trim()) return;
    addBusiness({
      name: newBusinessForm.name,
      ownerName: newBusinessForm.ownerName,
      phoneNumber: newBusinessForm.phoneNumber,
      address: newBusinessForm.address,
      businessType: newBusinessForm.businessType,
      currency: newBusinessForm.currency,
      logoDataUrl: newBusinessForm.logoDataUrl,
    });
    setNewBusinessForm({ name: '', ownerName: '', phoneNumber: '', address: '', businessType: 'Retail', currency: settings.currency, logoDataUrl: '' });
    setShowAddBusiness(false);
    toast({ title: t('businessAdded'), description: t('businessSwitched') });
  };

  const readImageFile = (file: File, onLoad: (value: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => onLoad(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  };

  const handleBusinessLogoUpload = (event: React.ChangeEvent<HTMLInputElement>, target: 'current' | 'new') => {
    const file = event.target.files?.[0];
    if (!file) return;
    readImageFile(file, (value) => {
      if (target === 'current') {
        setBusinessForm((prev) => ({ ...prev, businessLogo: value }));
      } else {
        setNewBusinessForm((prev) => ({ ...prev, logoDataUrl: value }));
      }
    });
    event.target.value = '';
  };

  const handleAddWallet = () => {
    if (!walletForm.name) return;
    addWallet({ name: walletForm.name, nameAm: walletForm.nameAm || walletForm.name, balance: Number(walletForm.balance) || 0, icon: walletForm.icon, color: walletForm.color });
    setWalletForm({ name: '', nameAm: '', balance: '', icon: 'banknote', color: '#16A34A' });
    setShowAddWallet(false);
  };

  const handleEditWallet = () => {
    if (!editingWalletId || !walletForm.name) return;
    editWallet(editingWalletId, { name: walletForm.name, nameAm: walletForm.nameAm || walletForm.name, icon: walletForm.icon, color: walletForm.color });
    setWalletForm({ name: '', nameAm: '', balance: '', icon: 'banknote', color: '#16A34A' });
    setEditingWalletId(null);
  };

  const startEditWallet = (wallet: typeof wallets[0]) => {
    setEditingWalletId(wallet.id);
    setWalletForm({ name: wallet.name, nameAm: wallet.nameAm, balance: String(wallet.balance), icon: wallet.icon, color: wallet.color });
  };

  const handleExportJSON = () => {
    void exportIndexedDbSnapshot().then((snapshot) => {
      downloadFile(JSON.stringify(snapshot, null, 2), `birrietopia_backup_${new Date().toISOString().split('T')[0]}.json`, 'application/json');
      localStorage.setItem('birrietopia_backup_date', snapshot.createdAt.split('T')[0] ?? snapshot.createdAt);
      toast({
        title: t('backupSaved'),
        description: `${t('lastBackup')}: ${new Date(snapshot.createdAt).toLocaleString(language === 'am' ? 'am-ET' : 'en-US')}`,
      });
    }).catch(() => {
      toast({ variant: 'destructive', title: t('cloudBackupFailed'), description: t('backup') });
    });
  };
  const handleExportCurrentBusiness = () => {
    void exportIndexedDbSnapshot({ businessId: currentBusiness.id }).then((snapshot) => {
      downloadFile(JSON.stringify(snapshot, null, 2), `${currentBusiness.name.replace(/\s+/g, '_').toLowerCase()}_backup.json`, 'application/json');
      toast({
        title: t('backupSaved'),
        description: `${currentBusiness.name} backup ready.`,
      });
    }).catch(() => {
      toast({ variant: 'destructive', title: t('cloudBackupFailed'), description: t('backup') });
    });
  };

  const handleCloudBackup = () => {
    if (isUploadingCloudBackup) return;
    setIsUploadingCloudBackup(true);
    toast({ title: t('cloudBackupStarted'), description: t('cloudBackupQueued') });
    void uploadIndexedDbBackup()
      .then(({ createdAt }) => {
        toast({ title: t('cloudBackupComplete'), description: `${t('lastBackup')}: ${new Date(createdAt).toLocaleString(language === 'am' ? 'am-ET' : 'en-US')}` });
      })
      .catch((error: unknown) => {
        toast({ variant: 'destructive', title: t('cloudBackupFailed'), description: error instanceof Error ? error.message : t('backup') });
      })
      .finally(() => setIsUploadingCloudBackup(false));
  };

  const handleInstallApp = () => {
    if (!canInstall) return;
    void promptInstall().then((accepted) => {
      toast({ title: accepted ? t('installPromptShown') : t('installPromptDismissed'), description: t('installBirrietopiaDesc') });
    });
  };

  function downloadFile(content: string, filename: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  const confirmDeleteWallet = () => {
    if (!pendingDeleteWalletId) return;
    deleteWallet(pendingDeleteWalletId);
    setPendingDeleteWalletId(null);
  };

  const handleImportBackupClick = () => {
    importBackupRef.current?.click();
  };

  const handleImportBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const json = await file.text();
      const snapshot = parseIndexedDbBackup(json);
      setPendingRestoreSnapshot(snapshot);
    } catch (error) {
      toast({ variant: 'destructive', title: t('restoreBackupFailed'), description: error instanceof Error ? error.message : t('restoreBackup') });
    } finally {
      event.target.value = '';
    }
  };

  const confirmRestoreBackup = () => {
    if (!pendingRestoreSnapshot || isRestoringBackup) return;
    setIsRestoringBackup(true);
    void restoreIndexedDbSnapshot(pendingRestoreSnapshot)
      .then(() => {
        toast({ title: t('restoreBackupSuccess'), description: t('restoreBackupReloading') });
        setPendingRestoreSnapshot(null);
        window.setTimeout(() => window.location.reload(), 400);
      })
      .catch((error: unknown) => {
        toast({ variant: 'destructive', title: t('restoreBackupFailed'), description: error instanceof Error ? error.message : t('restoreBackup') });
      })
      .finally(() => setIsRestoringBackup(false));
  };

  return (
    <div className="pb-4">
      <div className="bg-primary px-4 pb-5 pt-12">
        <h1 className="text-xl font-semibold text-primary-foreground">{t('settings')}</h1>
        <p className="mt-0.5 text-xs text-primary-foreground/80">{settings.businessName}</p>
      </div>

      <div className={`mt-4 px-4 ${settings.uiDensity === 'compact' ? 'space-y-2.5' : 'space-y-3.5'}`}>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Store size={16} className="text-primary" />
              <span className="text-sm font-semibold text-foreground">{t('multiBusiness')}</span>
            </div>
            <button onClick={() => setShowAddBusiness(true)} className="flex items-center gap-1 text-xs font-medium text-accent">
              <Plus size={14} /> {t('addNewBusiness')}
            </button>
          </div>
          <div className="rounded-xl bg-muted p-3">
            <p className="text-[11px] text-muted-foreground">{t('currentBusiness')}</p>
            <div className="mt-1 flex items-center gap-3">
              {currentBusiness.logoDataUrl ? (
                <img src={currentBusiness.logoDataUrl} alt={currentBusiness.name} className="h-10 w-10 rounded-xl object-cover" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <BriefcaseBusiness size={18} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{currentBusiness.name}</p>
                <p className="truncate text-xs text-muted-foreground">{currentBusiness.businessType || t('businessType')}</p>
              </div>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <label className="text-xs text-muted-foreground">{t('switchBusiness')}</label>
            <select value={settings.currentBusinessId} onChange={(event) => switchBusiness(event.target.value)} className="w-full rounded-xl border border-border bg-muted px-3 py-3 text-sm text-foreground outline-none">
              {settings.businesses.map((business) => (
                <option key={business.id} value={business.id}>{business.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-1 flex items-center gap-2"><User size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('businessProfile')}</span></div>
          {activeSection === 'business' ? (
            <div className="mt-3 space-y-3">
              <input ref={businessLogoRef} type="file" accept="image/*" className="hidden" onChange={(event) => handleBusinessLogoUpload(event, 'current')} />
              <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
                {businessForm.businessLogo ? (
                  <img src={businessForm.businessLogo} alt={businessForm.businessName} className="h-14 w-14 rounded-2xl object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ImagePlus size={20} />
                  </div>
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{t('businessLogo')}</p>
                  <p className="text-xs text-muted-foreground">{t('businessLogoHelp')}</p>
                </div>
                <button onClick={() => businessLogoRef.current?.click()} className="rounded-xl bg-secondary px-3 py-2 text-xs font-medium text-foreground">{t('upload')}</button>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t('businessName')}</label>
                <input value={businessForm.businessName} onChange={e => setBusinessForm((prev) => ({ ...prev, businessName: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t('ownerName')}</label>
                <input value={businessForm.ownerName} onChange={e => setBusinessForm((prev) => ({ ...prev, ownerName: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs text-muted-foreground">{t('phoneNumber')}</label>
                  <input value={businessForm.phoneNumber} onChange={e => setBusinessForm((prev) => ({ ...prev, phoneNumber: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">{t('businessType')}</label>
                  <select value={businessForm.businessType} onChange={e => setBusinessForm((prev) => ({ ...prev, businessType: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none">
                    {businessTypeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t('address')}</label>
                <textarea value={businessForm.address} onChange={e => setBusinessForm((prev) => ({ ...prev, address: e.target.value }))} className="mt-1 min-h-20 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">{t('currencySelection')}</label>
                <select value={businessForm.currency} onChange={e => setBusinessForm((prev) => ({ ...prev, currency: e.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none">
                  {currencyOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setActiveSection(null)} className="flex-1 rounded-xl border border-border py-2.5 text-sm text-muted-foreground">{t('cancel')}</button>
                <button onClick={handleSaveBusiness} className="flex-1 rounded-xl bg-primary py-2.5 text-sm text-primary-foreground">{t('save')}</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setActiveSection('business')} className="mt-3 w-full space-y-2 text-left">
              <div className="flex items-center justify-between py-1.5"><span className="text-xs text-muted-foreground">{t('business')}</span><span className="text-sm text-foreground">{settings.businessName}</span></div>
              <div className="flex items-center justify-between py-1.5"><span className="text-xs text-muted-foreground">{t('owner')}</span><span className="text-sm text-foreground">{settings.ownerName || '--'}</span></div>
              <div className="flex items-center justify-between py-1.5"><span className="text-xs text-muted-foreground">{t('phoneNumber')}</span><span className="text-sm text-foreground">{settings.phoneNumber || '--'}</span></div>
              <div className="flex items-center justify-between py-1.5"><span className="text-xs text-muted-foreground">{t('currency')}</span><span className="text-sm text-foreground">{settings.currency}</span></div>
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2"><Languages size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('languageRegion')}</span></div>
          <p className="mb-2 text-xs text-muted-foreground">{t('language')}</p>
          <div className="mb-4 flex gap-2">
            {[{ code: 'en', label: 'English' }, { code: 'am', label: 'Amharic' }].map((lang) => (
              <button key={lang.code} onClick={() => setLanguage(lang.code as 'en' | 'am')} className={`flex-1 rounded-xl border py-3 text-sm ${language === lang.code ? 'border-accent bg-brand-green-light text-primary' : 'border-border bg-muted text-muted-foreground'}`}>
                {lang.label}
              </button>
            ))}
          </div>
          <p className="mb-2 text-xs text-muted-foreground">{t('calendarType')}</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { code: 'auto' as const, label: t('auto') },
              { code: 'gregorian' as const, label: t('gregorian') },
              { code: 'ethiopian' as const, label: t('ethiopian') },
            ].map((calendar) => (
              <button key={calendar.code} onClick={() => setCalendarType(calendar.code)} className={`rounded-xl border py-3 text-sm ${settings.calendarType === calendar.code ? 'border-accent bg-brand-green-light text-primary' : 'border-border bg-muted text-muted-foreground'}`}>
                {calendar.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            {settings.theme === 'dark' ? <Moon size={16} className="text-primary" /> : <Sun size={16} className="text-primary" />}
            <span className="text-sm font-semibold text-foreground">{t('appearance')}</span>
          </div>
          <button onClick={toggleTheme} className="flex w-full items-center justify-between rounded-xl bg-muted p-3.5">
            <div className="flex items-center gap-3">
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${settings.theme === 'dark' ? 'bg-indigo-500/20' : 'bg-amber-100'}`}>
                {settings.theme === 'dark' ? <Moon size={15} className="text-indigo-400" /> : <Sun size={15} className="text-amber-600" />}
              </div>
              <div className="text-left">
                <p className="text-sm font-medium text-foreground">{t('darkMode')}</p>
                <p className="text-xs text-muted-foreground">{settings.theme === 'dark' ? t('on') : t('off')}</p>
              </div>
            </div>
            <div className={`h-7 w-12 rounded-full p-0.5 ${settings.theme === 'dark' ? 'bg-accent' : 'bg-border'}`}>
              <div className={`h-6 w-6 rounded-full bg-card shadow transition-transform ${settings.theme === 'dark' ? 'translate-x-5' : 'translate-x-0'}`} />
            </div>
          </button>
          <div className="mt-3 rounded-xl bg-muted p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <MonitorSmartphone size={15} className="text-primary" />
              <p className="text-sm font-medium text-foreground">{t('compactMode')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'comfortable', label: t('comfortableMode') },
                { value: 'compact', label: t('compactModeShort') },
              ].map((option) => (
                <button key={option.value} onClick={() => updateSettings({ uiDensity: option.value as 'comfortable' | 'compact' })} className={`rounded-xl border px-3 py-2.5 text-sm ${settings.uiDensity === option.value ? 'border-accent bg-card text-primary' : 'border-border text-muted-foreground'}`}>
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {(canInstall || isInstalled) && (
            <button onClick={handleInstallApp} disabled={!canInstall} className="mt-3 flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 text-left disabled:cursor-default disabled:opacity-80">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Smartphone size={15} className="text-primary" /></div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{t('installBirrietopia')}</p>
                <p className="text-xs text-muted-foreground">{t('installBirrietopiaDesc')}</p>
              </div>
              <span className={`rounded-full px-2 py-1 text-[10px] font-medium ${isInstalled ? 'bg-success-soft text-success-foreground' : 'bg-info-soft text-info-foreground'}`}>{isInstalled ? t('installed') : t('open')}</span>
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><Wallet size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('wallets')}</span></div>
            <button onClick={() => setShowAddWallet(true)} className="flex items-center gap-1 text-xs font-medium text-accent"><Plus size={14} /> {t('add')}</button>
          </div>
          <div className="mt-3 space-y-2">
            {wallets.map((wallet) => {
              const Icon = walletIcons[wallet.icon] ?? Banknote;
              const canDelete = wallet.balance === 0;
              return (
                <div key={wallet.id} className="flex items-center gap-3 rounded-xl bg-muted p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: `${wallet.color}20` }}>
                    <Icon size={16} style={{ color: wallet.color }} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{language === 'am' ? wallet.nameAm : wallet.name}</p>
                    <p className="text-xs text-muted-foreground">{formatCurrency(wallet.balance)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => startEditWallet(wallet)} className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary"><Pencil size={12} className="text-primary" /></button>
                    <button onClick={() => canDelete && setPendingDeleteWalletId(wallet.id)} className={`flex h-7 w-7 items-center justify-center rounded-lg ${canDelete ? 'bg-destructive/10' : 'cursor-not-allowed bg-muted'}`} title={canDelete ? '' : t('cannotDeleteWallet')}>
                      {canDelete ? <Trash2 size={13} className="text-destructive" /> : <AlertTriangle size={13} className="text-muted-foreground" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2"><Cloud size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('backup')}</span></div>
          <input ref={importBackupRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => void handleImportBackup(event)} />
          <div className="rounded-xl bg-muted p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{t('autoBackup')}</p>
                <p className="text-xs text-muted-foreground">{t('autoBackupHelp')}</p>
              </div>
              <button onClick={() => updateSettings({ autoBackupEnabled: !settings.autoBackupEnabled, backupFrequency: !settings.autoBackupEnabled && settings.backupFrequency === 'manual' ? 'daily' : settings.backupFrequency })} className={`h-7 w-12 rounded-full p-0.5 ${settings.autoBackupEnabled ? 'bg-accent' : 'bg-border'}`}>
                <div className={`h-6 w-6 rounded-full bg-card shadow transition-transform ${settings.autoBackupEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { value: 'manual', label: t('manualBackup') },
                { value: 'daily', label: t('dailyBackup') },
                { value: 'weekly', label: t('weeklyBackup') },
              ].map((option) => (
                <button key={option.value} onClick={() => updateSettings({ backupFrequency: option.value as 'manual' | 'daily' | 'weekly', autoBackupEnabled: option.value !== 'manual' })} className={`rounded-xl border px-3 py-2.5 text-xs ${settings.backupFrequency === option.value ? 'border-accent bg-card text-primary' : 'border-border text-muted-foreground'}`}>
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <button onClick={handleExportCurrentBusiness} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Store size={15} className="text-primary" /></div>
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-foreground">{t('currentBusiness')} {t('backup')}</p>
                <p className="text-xs text-muted-foreground">{currentBusiness.name}</p>
              </div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
            <button onClick={handleExportJSON} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Cloud size={15} className="text-primary" /></div>
              <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">{t('jsonBackup')}</p></div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
            <button onClick={handleCloudBackup} disabled={isUploadingCloudBackup} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 text-left disabled:cursor-not-allowed disabled:opacity-60">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Upload size={15} className="text-primary" /></div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{t('cloudBackup')}</p>
                <p className="text-xs text-muted-foreground">{t('manualCloudBackup')}</p>
              </div>
              <span className="text-xs font-medium text-muted-foreground">{isUploadingCloudBackup ? t('syncStatus') : t('backup')}</span>
            </button>
            <button onClick={handleImportBackupClick} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><RotateCcw size={15} className="text-primary" /></div>
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-foreground">{t('restoreBackup')}</p>
                <p className="text-xs text-muted-foreground">{t('restoreBackupDesc')}</p>
              </div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="mb-3 text-sm font-semibold text-foreground">{t('proFeatures')}</p>
          <div className="space-y-2">
            <button onClick={() => navigate('/subscription')} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-amber-light"><Crown size={15} className="text-brand-amber" /></div>
              <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">{t('subscription')}</p></div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
            {isPro && (
              <button onClick={() => navigate('/roles')} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Shield size={15} className="text-brand-purple" /></div>
                <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">{t('teamRoles')}</p></div>
                <ChevronRight size={16} className="text-muted-foreground" />
              </button>
            )}
            {isPro && (
              <button onClick={() => navigate('/sync')} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><Cloud size={15} className="text-brand-blue" /></div>
                <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">{t('cloudSync')}</p></div>
                <ChevronRight size={16} className="text-muted-foreground" />
              </button>
            )}
            <button onClick={() => navigate('/login')} className="flex w-full items-center gap-3 rounded-xl bg-muted p-3.5 active:bg-border">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary"><User size={15} className="text-accent" /></div>
              <div className="flex-1 text-left"><p className="text-sm font-medium text-foreground">{t('account')}</p></div>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2"><Info size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('systemInfo')}</span></div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('version')}</span><span className="text-foreground">1.0.0</span></div>
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('buildNumber')}</span><span className="text-foreground">100</span></div>
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('offlineModeStatus')}</span><span className="text-foreground">{syncState.isOnline ? t('online') : t('offline')}</span></div>
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('storageUsage')}</span><span className="text-foreground">{formatStorageSize(storageUsage.used)} / {formatStorageSize(storageUsage.available)}</span></div>
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('databaseVersion')}</span><span className="text-foreground">{db.verno.toFixed(0)}</span></div>
            <div className="flex items-center justify-between rounded-xl bg-muted px-3 py-2.5"><span className="text-muted-foreground">{t('appMode')}</span><span className="text-foreground">{syncState.mode}</span></div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2"><CircleHelp size={16} className="text-primary" /><span className="text-sm font-semibold text-foreground">{t('aboutUs')}</span></div>
          <div className="rounded-2xl bg-muted p-4">
            <p className="text-sm font-semibold text-foreground">Birrietopia</p>
            <p className="mt-1 text-xs text-muted-foreground">{t('aboutBirrietopiaBlurb')}</p>
            <div className="mt-3 space-y-1 text-xs text-muted-foreground">
              <p>{t('mission')}: {t('birrietopiaMission')}</p>
              <p>{t('version')}: 1.0.0</p>
              <p>{t('developerInfo')}: Birrietopia Team</p>
              <p>{t('supportContact')}: support@birrietopia.app</p>
            </div>
          </div>
        </div>
      </div>

      {(showAddWallet || editingWalletId) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => { setShowAddWallet(false); setEditingWalletId(null); setWalletForm({ name: '', nameAm: '', balance: '', icon: 'banknote', color: '#16A34A' }); }} />
          <div className="relative w-full max-w-[430px] rounded-t-3xl bg-card p-5 pb-8">
            <h3 className="mb-4 font-semibold text-foreground">{editingWalletId ? t('editWallet') : t('addWallet')}</h3>
            <div className="space-y-3">
              <input placeholder={t('walletName')} value={walletForm.name} onChange={e => setWalletForm((prev) => ({ ...prev, name: e.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              <input placeholder={t('walletNameAm')} value={walletForm.nameAm} onChange={e => setWalletForm((prev) => ({ ...prev, nameAm: e.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              {!editingWalletId && <input type="number" placeholder={t('initialBalance')} value={walletForm.balance} onChange={e => setWalletForm((prev) => ({ ...prev, balance: e.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />}
              <div>
                <p className="mb-2 text-xs text-muted-foreground">{t('walletType')}</p>
                <div className="flex gap-2">
                  {walletIconOptions.map((option) => (
                    <button key={option.key} onClick={() => setWalletForm((prev) => ({ ...prev, icon: option.key }))} className={`flex-1 rounded-xl border py-2.5 ${walletForm.icon === option.key ? 'border-accent bg-brand-green-light' : 'border-border bg-muted'}`}>
                      <div className="flex items-center justify-center gap-2">
                        <option.Icon size={16} className={walletForm.icon === option.key ? 'text-primary' : 'text-muted-foreground'} />
                        <span className={`text-xs ${walletForm.icon === option.key ? 'text-primary' : 'text-muted-foreground'}`}>{option.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs text-muted-foreground">{t('color')}</p>
                <div className="flex flex-wrap gap-2">
                  {walletColors.map((color) => (
                    <button key={color} onClick={() => setWalletForm((prev) => ({ ...prev, color }))} className={`h-8 w-8 rounded-full border-2 ${walletForm.color === color ? 'scale-110 border-foreground' : 'border-transparent'}`} style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>
              <button onClick={editingWalletId ? handleEditWallet : handleAddWallet} className="w-full rounded-xl bg-primary py-3 font-medium text-primary-foreground">{t('save')}</button>
            </div>
          </div>
        </div>
      )}

      {showAddBusiness && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowAddBusiness(false)} />
          <div className="relative w-full max-w-[430px] rounded-t-3xl bg-card p-5 pb-8 sm:rounded-3xl">
            <input ref={newBusinessLogoRef} type="file" accept="image/*" className="hidden" onChange={(event) => handleBusinessLogoUpload(event, 'new')} />
            <h3 className="mb-4 font-semibold text-foreground">{t('addNewBusiness')}</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-muted p-3">
                {newBusinessForm.logoDataUrl ? <img src={newBusinessForm.logoDataUrl} alt={newBusinessForm.name} className="h-12 w-12 rounded-2xl object-cover" /> : <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Package2 size={18} /></div>}
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{t('businessLogo')}</p>
                  <p className="text-xs text-muted-foreground">{t('businessLogoHelp')}</p>
                </div>
                <button onClick={() => newBusinessLogoRef.current?.click()} className="rounded-xl bg-secondary px-3 py-2 text-xs font-medium text-foreground">{t('upload')}</button>
              </div>
              <input placeholder={t('businessName')} value={newBusinessForm.name} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, name: event.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              <input placeholder={t('ownerName')} value={newBusinessForm.ownerName} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, ownerName: event.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              <input placeholder={t('phoneNumber')} value={newBusinessForm.phoneNumber} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, phoneNumber: event.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              <textarea placeholder={t('address')} value={newBusinessForm.address} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, address: event.target.value }))} className="min-h-20 w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none" />
              <div className="grid grid-cols-2 gap-3">
                <select value={newBusinessForm.businessType} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, businessType: event.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none">
                  {businessTypeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <select value={newBusinessForm.currency} onChange={(event) => setNewBusinessForm((prev) => ({ ...prev, currency: event.target.value }))} className="w-full rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none">
                  {currencyOptions.map((option) => <option key={option.code} value={option.code}>{option.code}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowAddBusiness(false)} className="flex-1 rounded-xl border border-border py-2.5 text-sm text-muted-foreground">{t('cancel')}</button>
                <button onClick={handleAddBusiness} className="flex-1 rounded-xl bg-primary py-2.5 text-sm text-primary-foreground">{t('save')}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DestructiveActionDialog open={pendingDeleteWalletId !== null} onOpenChange={(open) => { if (!open) setPendingDeleteWalletId(null); }} title={t('deleteWarningTitle')} description={t('deleteWarningMessage')} confirmLabel={t('confirmDelete')} cancelLabel={t('cancel')} onConfirm={confirmDeleteWallet} />
      <DestructiveActionDialog open={pendingRestoreSnapshot !== null} onOpenChange={(open) => { if (!open && !isRestoringBackup) setPendingRestoreSnapshot(null); }} title={t('restoreBackupConfirmTitle')} description={t('restoreBackupConfirmMessage')} confirmLabel={isRestoringBackup ? t('syncStatus') : t('restoreBackup')} cancelLabel={t('cancel')} onConfirm={confirmRestoreBackup} />
    </div>
  );
}
