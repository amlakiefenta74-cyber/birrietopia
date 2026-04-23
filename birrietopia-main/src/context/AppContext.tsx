import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { formatAppDate, resolveCalendarType } from '@/services/calendarService';
import { db, type AppSettingsRecord, type StoredZReport } from '@/lib/db';
import { generateId, loadFromStorage, runMigrations, saveAutoBackup } from '@/lib/storage';
import { useStorageWarning } from '@/hooks/useStorageWarning';
import { OnboardingWizard } from '@/components/OnboardingWizard';
import { validateTransaction, validateWallet, canDeleteWallet, validatePerson, canDeletePerson, validateDebt, validatePayment, validateInvoice, validateInventoryItem, validateStockMovement, validateBudget } from '@/lib/validators';
import { translations } from '@/lib/translations';
import type { Language } from '@/lib/translations';
import { applyTxToWallets, calcTotalCashOnHand } from '@/services/walletService';
import { filterCurrentMonthTransactions, calcTotalIncome, calcTotalExpense, calcNetProfit, canUserCreateTransaction } from '@/services/transactionService';
import { calcOverdueDays } from '@/services/debtService';
import { getCategoryNameById, getCategoryIconById } from '@/services/categoryService';
import { calcCategorySpending, findActiveBudget } from '@/services/budgetService';
import { useSubscription } from '@/context/SubscriptionContext';
import { createDataProvider } from '@/providers/createDataProvider';
import type { ProviderBootstrapData } from '@/providers/DataProvider';
import { syncQueue } from '@/sync/syncQueue';
import { applyDebtRepaymentMutation, applyInvoicePaymentMutation, applyTransactionMutation } from '@/services/financialMutations';
import { useAuth } from '@/context/AuthContext';
import { canUserCreateInvoice } from '@/services/invoiceService';
import { canUserCreateInventoryItem } from '@/services/inventoryService';
import { getLocaleCode, formatGregorianDate } from '@/lib/i18n';
import type { AccessPolicy } from '@/lib/accessControl';
import { toast } from '@/hooks/use-toast';

const ONBOARDING_DONE_KEY = 'birrietopia_onboarding_done';
const SETTINGS_RECORD_ID = 'app-settings';
const DEFAULT_BUSINESS_ID = 'business_default';

function isExistingUser(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === 'true' || localStorage.getItem('birrietopia_data_settings') !== null || localStorage.getItem('birrietopia_data_wallets') !== null;
  } catch { return false; }
}

export type { Language };

export interface EntityMeta { id: string; createdAt: string; updatedAt: string; deletedAt: string | null; businessId?: string; }
export interface Wallet extends EntityMeta { name: string; nameAm: string; balance: number; icon: string; color: string; }
export interface SubCategory { id: string; name: string; nameAm: string; parentId: string; }
export interface Category { id: string; name: string; nameAm: string; type: 'income' | 'expense'; icon: string; subcategories: SubCategory[]; }
export interface Transaction extends EntityMeta { type: 'income' | 'expense' | 'transfer'; amount: number; categoryId: string; walletId: string; toWalletId?: string; date: string; note: string; linkedDebtId?: string; }
export interface DiftarPerson extends EntityMeta { name: string; phone: string; type: 'customer' | 'supplier'; }
export interface DebtPayment { id: string; amount: number; date: string; note: string; walletId?: string; linkedTransactionId?: string; }
export interface Debt extends EntityMeta { personId: string; description: string; amount: number; paidAmount: number; dueDate?: string; payments: DebtPayment[]; status: 'paid' | 'partial' | 'unpaid' | 'overdue'; }
export type GoalType = 'collection' | 'savings' | 'profit';
export interface Goal extends EntityMeta { name: string; type: GoalType; targetAmount: number; currentAmount: number; deadline?: string; }
export interface InvoiceItem { description: string; quantity: number; unitPrice: number; }
export interface Invoice extends EntityMeta { personId: string; items: InvoiceItem[]; totalAmount: number; status: 'draft' | 'sent' | 'paid'; dueDate?: string; note: string; }
export type InventoryUnit = 'pcs' | 'kg' | 'liter' | 'box' | 'bag' | 'meter';
export type InventoryCategory = string;
export interface InventoryCategoryRecord { id: string; name: string; nameAm: string; color?: string; createdAt?: string; updatedAt?: string; }
export interface StockMovement { id: string; type: 'in' | 'out'; quantity: number; date: string; note: string; }
export interface InventoryItem extends EntityMeta { name: string; nameAm: string; quantity: number; unitPrice: number; sellingPrice: number; unit: InventoryUnit; category: InventoryCategory; lowStockThreshold: number; supplier: string; notes: string; movements: StockMovement[]; }
export type BudgetPeriod = 'weekly' | 'monthly' | 'custom';
export interface BudgetCategoryAllocation { categoryId: string; amount: number; }
export interface BudgetEntry extends EntityMeta { name: string; nameAm: string; amount: number; category: string; period: BudgetPeriod; startDate: string; endDate: string; categoryAllocations: BudgetCategoryAllocation[]; }
export interface ZReport extends EntityMeta { date: string; totalIncome: number; totalExpense: number; expectedCash: number; countedCash: number; difference: number; }
export type CalendarType = 'gregorian' | 'ethiopian' | 'auto';
export type ThemeMode = 'light' | 'dark';
export type UiDensity = 'comfortable' | 'compact';
export type BackupFrequency = 'manual' | 'daily' | 'weekly';
export interface BusinessProfile {
  id: string;
  name: string;
  ownerName: string;
  phoneNumber: string;
  address: string;
  businessType: string;
  currency: string;
  logoDataUrl?: string;
  inventoryCategories: InventoryCategoryRecord[];
  createdAt: string;
  updatedAt: string;
}
export interface AppSettings {
  businessName: string;
  ownerName: string;
  phoneNumber: string;
  address: string;
  businessType: string;
  businessLogo?: string;
  language: Language;
  currency: string;
  calendarType: CalendarType;
  theme: ThemeMode;
  uiDensity: UiDensity;
  autoBackupEnabled: boolean;
  backupFrequency: BackupFrequency;
  currentBusinessId: string;
  businesses: BusinessProfile[];
  inventoryCategories: InventoryCategoryRecord[];
}
export interface SyncState { isOnline: boolean; isSyncing: boolean; pendingCount: number; lastSyncAt: string | null; lastError: string | null; cloudConfigured: boolean; mode: 'local-only' | 'local+cloud'; }

interface AppContextType {
  settings: AppSettings; wallets: Wallet[]; transactions: Transaction[]; categories: Category[]; diftarPeople: DiftarPerson[]; debts: Debt[]; goals: Goal[]; invoices: Invoice[]; inventory: InventoryItem[]; inventoryCategories: InventoryCategoryRecord[]; budgets: BudgetEntry[]; zReports: ZReport[]; language: Language;
  totalCashOnHand: number; totalIncome: number; totalExpense: number; netProfit: number; syncState: SyncState;
  currentBusiness: BusinessProfile;
  updateSettings: (s: Partial<AppSettings>) => void; setLanguage: (lang: Language) => void; addTransaction: (t: Omit<Transaction, keyof EntityMeta>) => void; editTransaction: (id: string, updates: Omit<Transaction, keyof EntityMeta>) => void; deleteTransaction: (id: string) => void; getTransaction: (id: string) => Transaction | undefined;
  addBusiness: (business: Pick<BusinessProfile, 'name' | 'ownerName' | 'phoneNumber' | 'address' | 'businessType' | 'currency' | 'logoDataUrl'>) => void;
  switchBusiness: (businessId: string) => void;
  addWallet: (w: Omit<Wallet, keyof EntityMeta>) => void; editWallet: (id: string, w: Partial<Wallet>) => void; deleteWallet: (id: string) => void;
  addDiftarPerson: (p: Omit<DiftarPerson, keyof EntityMeta>) => void; editDiftarPerson: (id: string, p: Partial<DiftarPerson>) => void; deleteDiftarPerson: (id: string) => void;
  addDebt: (d: Omit<Debt, keyof EntityMeta | 'payments' | 'status'>) => void; recordPayment: (debtId: string, payment: Omit<DebtPayment, 'id' | 'linkedTransactionId'>, personType: 'customer' | 'supplier') => void; deleteDebt: (id: string) => void;
  addGoal: (g: Omit<Goal, keyof EntityMeta | 'currentAmount'>) => void; editGoal: (id: string, updates: Partial<Goal>) => void; deleteGoal: (id: string) => void;
  addInvoice: (inv: Omit<Invoice, keyof EntityMeta>) => void; markInvoicePaid: (id: string, walletId: string) => void; convertInvoiceToDebt: (id: string) => void; deleteInvoice: (id: string) => void;
  addInventoryItem: (item: Omit<InventoryItem, keyof EntityMeta | 'movements'>) => void; editInventoryItem: (id: string, updates: Partial<InventoryItem>) => void; deleteInventoryItem: (id: string) => void; addStockMovement: (itemId: string, movement: Omit<StockMovement, 'id'>) => void;
  addInventoryCategory: (category: Omit<InventoryCategoryRecord, 'id'>) => void; editInventoryCategory: (id: string, updates: Omit<InventoryCategoryRecord, 'id'>) => void; deleteInventoryCategory: (id: string) => void;
  addBudget: (b: Omit<BudgetEntry, keyof EntityMeta>) => void; editBudget: (id: string, updates: Partial<BudgetEntry>) => void; deleteBudget: (id: string) => void;
  closeStore: (countedCash: number, date?: string) => void; exportDailyCashBook: (date?: string) => void; exportMonthlyReport: (year?: number, month?: number) => void; exportTransactionList: () => void; triggerSync: () => void;
  getBudgetSpentByCategory: (categoryId: string, startDate: string, endDate: string) => number; getActiveBudget: () => BudgetEntry | undefined; toggleTheme: () => void; setCalendarType: (ct: CalendarType) => void; formatDate: (dateStr: string) => string; getResolvedCalendarType: () => Exclude<CalendarType, 'auto'>; t: (key: string) => string; formatCurrency: (amount: number) => string; getCategoryName: (id: string) => string; getCategoryIcon: (id: string) => string; getWalletName: (id: string) => string; getOverdueDays: (debt: Debt) => number; getInventoryCategoryName: (id: string) => string;
}

const nowIso = () => new Date().toISOString();
const activeOnly = <T extends EntityMeta>(items: T[]) => items.filter((item) => item.deletedAt === null);
const withMeta = <T extends { id?: string; createdAt?: string; updatedAt?: string; deletedAt?: string | null }>(item: T): T & EntityMeta => ({ ...item, id: item.id ?? generateId(), createdAt: item.createdAt ?? nowIso(), updatedAt: item.updatedAt ?? item.createdAt ?? nowIso(), deletedAt: item.deletedAt ?? null });
const computeDebtStatus = (debt: Pick<Debt, 'amount' | 'paidAmount' | 'dueDate'>): Debt['status'] => debt.paidAmount >= debt.amount ? 'paid' : debt.paidAmount > 0 ? 'partial' : debt.dueDate && new Date(debt.dueDate) < new Date() ? 'overdue' : 'unpaid';

const defaultWallets: Wallet[] = [
  withMeta({ id: 'w1', name: 'Cash', nameAm: 'ጥሬ ገንዘብ', balance: 18500, icon: 'banknote', color: '#16A34A' }),
  withMeta({ id: 'w2', name: 'Telebirr', nameAm: 'ቴሌብር', balance: 12300, icon: 'smartphone', color: '#F59E0B' }),
];
const defaultTransactions: Transaction[] = [
  withMeta({ id: 't1', type: 'income', amount: 6500, categoryId: 'sc1', walletId: 'w1', date: '2026-03-31', note: 'Daily product sales' }),
  withMeta({ id: 't2', type: 'expense', amount: 1800, categoryId: 'sc4', walletId: 'w1', date: '2026-03-31', note: 'Raw materials from market' }),
];
const defaultPeople: DiftarPerson[] = [withMeta({ id: 'dp1', name: 'Abebe Girma', phone: '0911234567', type: 'customer' }), withMeta({ id: 'dp2', name: 'Solomon Trading PLC', phone: '0933456789', type: 'supplier' })];
const defaultDebts: Debt[] = [withMeta({ id: 'd1', personId: 'dp1', description: 'Coffee shop supplies', amount: 3500, paidAmount: 1000, dueDate: '2026-04-15', payments: [{ id: 'p1', amount: 1000, date: '2026-03-10', note: 'Partial payment', walletId: 'w1' }], status: 'partial' })];
const defaultInventoryCategories: InventoryCategoryRecord[] = [
  { id: 'food', name: 'Food', nameAm: 'ምግብ', color: '#F59E0B', createdAt: nowIso(), updatedAt: nowIso() },
  { id: 'beverage', name: 'Beverage', nameAm: 'መጠጥ', color: '#0EA5E9', createdAt: nowIso(), updatedAt: nowIso() },
  { id: 'supplies', name: 'Supplies', nameAm: 'አቅርቦት', color: '#8B5CF6', createdAt: nowIso(), updatedAt: nowIso() },
  { id: 'electronics', name: 'Electronics', nameAm: 'ኤሌክትሮኒክስ', color: '#6366F1', createdAt: nowIso(), updatedAt: nowIso() },
  { id: 'clothing', name: 'Clothing', nameAm: 'ልብስ', color: '#EC4899', createdAt: nowIso(), updatedAt: nowIso() },
  { id: 'other', name: 'Other', nameAm: 'ሌላ', color: '#64748B', createdAt: nowIso(), updatedAt: nowIso() },
];
const cloneInventoryCategories = (categories: InventoryCategoryRecord[]) => categories.map((category) => ({ ...category }));
const createBusinessProfile = (overrides: Partial<BusinessProfile> & Pick<BusinessProfile, 'name' | 'ownerName' | 'currency'>): BusinessProfile => ({
  id: overrides.id ?? generateId(),
  name: overrides.name,
  ownerName: overrides.ownerName,
  phoneNumber: overrides.phoneNumber ?? '',
  address: overrides.address ?? '',
  businessType: overrides.businessType ?? 'Retail',
  currency: overrides.currency,
  logoDataUrl: overrides.logoDataUrl,
  inventoryCategories: cloneInventoryCategories(overrides.inventoryCategories ?? defaultInventoryCategories),
  createdAt: overrides.createdAt ?? nowIso(),
  updatedAt: overrides.updatedAt ?? overrides.createdAt ?? nowIso(),
});
const getBusinessCategories = (business?: BusinessProfile) => business?.inventoryCategories?.length ? cloneInventoryCategories(business.inventoryCategories) : cloneInventoryCategories(defaultInventoryCategories);
const normalizeBusinessEntities = <T extends EntityMeta>(items: T[], businessId: string) => {
  let changed = false;
  const normalized = items.map((item) => {
    if (item.businessId) return item;
    changed = true;
    return { ...item, businessId };
  });
  return { items: normalized, changed };
};
function syncSettingsWithCurrentBusiness(next: AppSettings): AppSettings {
  const businesses = next.businesses.length
    ? next.businesses.map((business) => ({
        ...business,
        inventoryCategories: getBusinessCategories(business),
      }))
    : [createBusinessProfile({
      id: next.currentBusinessId || DEFAULT_BUSINESS_ID,
      name: next.businessName || 'My Business',
      ownerName: next.ownerName,
      phoneNumber: next.phoneNumber,
      address: next.address,
      businessType: next.businessType,
      currency: next.currency,
      logoDataUrl: next.businessLogo,
      inventoryCategories: next.inventoryCategories,
    })];

  const currentBusinessId = next.currentBusinessId || businesses[0].id;
  const activeBusiness = businesses.find((business) => business.id === currentBusinessId) ?? businesses[0];
  const syncedBusiness: BusinessProfile = {
    ...activeBusiness,
    name: next.businessName || activeBusiness.name,
    ownerName: next.ownerName,
    phoneNumber: next.phoneNumber,
    address: next.address,
    businessType: next.businessType,
    currency: next.currency,
    logoDataUrl: next.businessLogo,
    inventoryCategories: getBusinessCategories({
      ...activeBusiness,
      inventoryCategories: next.inventoryCategories,
    }),
    updatedAt: nowIso(),
  };

  return {
    ...next,
    currentBusinessId: syncedBusiness.id,
    businesses: businesses.map((business) => (business.id === syncedBusiness.id ? syncedBusiness : business)),
    businessName: syncedBusiness.name,
    ownerName: syncedBusiness.ownerName,
    phoneNumber: syncedBusiness.phoneNumber,
    address: syncedBusiness.address,
    businessType: syncedBusiness.businessType,
    businessLogo: syncedBusiness.logoDataUrl,
    currency: syncedBusiness.currency,
    inventoryCategories: getBusinessCategories(syncedBusiness),
  };
}
function normalizeSettingsRecord(record: AppSettingsRecord): AppSettings {
  const legacyBusiness = createBusinessProfile({
    id: record.currentBusinessId ?? DEFAULT_BUSINESS_ID,
    name: record.businessName || 'My Business',
    ownerName: record.ownerName || '',
    phoneNumber: record.phoneNumber ?? '',
    address: record.address ?? '',
    businessType: record.businessType ?? 'Retail',
    currency: record.currency || 'ETB',
    logoDataUrl: record.businessLogo,
    inventoryCategories: record.inventoryCategories,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
  const businesses = record.businesses?.length
    ? record.businesses.map((business) => createBusinessProfile({
      ...business,
      inventoryCategories: business.inventoryCategories,
    }))
    : [legacyBusiness];
  const currentBusiness = businesses.find((business) => business.id === (record.currentBusinessId ?? legacyBusiness.id)) ?? businesses[0];

  return syncSettingsWithCurrentBusiness({
    businessName: currentBusiness.name,
    ownerName: currentBusiness.ownerName,
    phoneNumber: currentBusiness.phoneNumber,
    address: currentBusiness.address,
    businessType: currentBusiness.businessType,
    businessLogo: currentBusiness.logoDataUrl,
    language: record.language,
    currency: currentBusiness.currency,
    calendarType: record.calendarType ?? 'auto',
    theme: record.theme ?? 'light',
    uiDensity: record.uiDensity ?? 'comfortable',
    autoBackupEnabled: record.autoBackupEnabled ?? false,
    backupFrequency: record.backupFrequency ?? 'manual',
    currentBusinessId: currentBusiness.id,
    businesses,
    inventoryCategories: getBusinessCategories(currentBusiness),
  });
}
export const defaultCategories: Category[] = [
  { id: 'c1', name: 'Sales', nameAm: 'ሽያጭ', type: 'income', icon: '🛒', subcategories: [{ id: 'sc1', name: 'Product Sales', nameAm: 'የምርት ሽያጭ', parentId: 'c1' }, { id: 'sc2', name: 'Service', nameAm: 'አገልግሎት', parentId: 'c1' }] },
  { id: 'c2', name: 'Other Income', nameAm: 'ሌላ ገቢ', type: 'income', icon: '💰', subcategories: [{ id: 'sc11', name: 'Debt Collection', nameAm: 'ዕዳ መሰባሰብ', parentId: 'c2' }] },
  { id: 'c3', name: 'Inventory', nameAm: 'ክምችት', type: 'expense', icon: '📦', subcategories: [{ id: 'sc4', name: 'Raw Materials', nameAm: 'ጥሬ ዕቃ', parentId: 'c3' }] },
  { id: 'c8', name: 'Miscellaneous', nameAm: 'ልዩ ልዩ', type: 'expense', icon: '📋', subcategories: [{ id: 'sc12', name: 'Debt Payment', nameAm: 'ዕዳ ክፍያ', parentId: 'c8' }] },
];

const loadPdfExportModule = () => import('@/services/pdfExportService');

function showGuardError(title: string, description: string) {
  toast({
    variant: 'destructive',
    title,
    description,
  });
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { providerMode, canUseFeature, isWithinLimit } = useSubscription();
  const { user, hasPermission } = useAuth();
  const dataProvider = useMemo(() => createDataProvider(providerMode), [providerMode]);
  const [hydrated, setHydrated] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(() => isExistingUser());
  const [settings, setSettings] = useState<AppSettings>(() => normalizeSettingsRecord({
    id: SETTINGS_RECORD_ID,
    businessName: '',
    ownerName: '',
    phoneNumber: '',
    address: '',
    businessType: 'Retail',
    businessLogo: '',
    language: 'en',
    currency: 'ETB',
    calendarType: 'auto',
    theme: 'light',
    uiDensity: 'comfortable',
    autoBackupEnabled: false,
    backupFrequency: 'manual',
    currentBusinessId: DEFAULT_BUSINESS_ID,
    businesses: [createBusinessProfile({ id: DEFAULT_BUSINESS_ID, name: 'My Business', ownerName: '', currency: 'ETB' })],
    inventoryCategories: defaultInventoryCategories,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    deletedAt: null,
  }));
  const [walletsState, setWalletsState] = useState<Wallet[]>([]), [transactionsState, setTransactionsState] = useState<Transaction[]>([]), [diftarPeopleState, setDiftarPeopleState] = useState<DiftarPerson[]>([]), [debtsState, setDebtsState] = useState<Debt[]>([]), [goalsState, setGoalsState] = useState<Goal[]>([]), [invoicesState, setInvoicesState] = useState<Invoice[]>([]), [inventoryState, setInventoryState] = useState<InventoryItem[]>([]), [budgetsState, setBudgetsState] = useState<BudgetEntry[]>([]), [zReportsState, setZReportsState] = useState<ZReport[]>([]);
  const [syncState, setSyncState] = useState<SyncState>({ isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false, isSyncing: false, pendingCount: 0, lastSyncAt: null, lastError: null, cloudConfigured: false, mode: providerMode === 'PRO_MODE' ? 'local+cloud' : 'local-only' });
  const bootstrappedRef = useRef(false);
  useStorageWarning();

  const currentBusinessId = settings.currentBusinessId;
  const currentBusiness = useMemo(() => settings.businesses.find((business) => business.id === currentBusinessId) ?? settings.businesses[0], [currentBusinessId, settings.businesses]);
  const activeBusinessOnly = useCallback(<T extends EntityMeta>(items: T[]) => activeOnly(items).filter((item) => (item.businessId ?? currentBusinessId) === currentBusinessId), [currentBusinessId]);
  const wallets = useMemo(() => activeBusinessOnly(walletsState), [activeBusinessOnly, walletsState]);
  const transactions = useMemo(() => activeBusinessOnly(transactionsState), [activeBusinessOnly, transactionsState]);
  const diftarPeople = useMemo(() => activeBusinessOnly(diftarPeopleState), [activeBusinessOnly, diftarPeopleState]);
  const debts = useMemo(() => activeBusinessOnly(debtsState), [activeBusinessOnly, debtsState]);
  const goals = useMemo(() => activeBusinessOnly(goalsState), [activeBusinessOnly, goalsState]);
  const invoices = useMemo(() => activeBusinessOnly(invoicesState), [activeBusinessOnly, invoicesState]);
  const inventory = useMemo(() => activeBusinessOnly(inventoryState), [activeBusinessOnly, inventoryState]);
  const budgets = useMemo(() => activeBusinessOnly(budgetsState), [activeBusinessOnly, budgetsState]);
  const zReports = useMemo(() => activeBusinessOnly(zReportsState), [activeBusinessOnly, zReportsState]);
  const language = settings.language;
  const accessPolicy = useMemo<AccessPolicy>(() => ({
    role: user?.role ?? 'owner',
    hasPermission,
    canUseFeature,
    isWithinLimit,
  }), [canUseFeature, hasPermission, isWithinLimit, user?.role]);
  const persistSettings = useCallback((next: AppSettings) => {
    const synced = syncSettingsWithCurrentBusiness(next);
    void dataProvider.saveSettings({ id: SETTINGS_RECORD_ID, ...synced, createdAt: nowIso(), updatedAt: nowIso(), deletedAt: null });
  }, [dataProvider]);

  useEffect(() => {
    runMigrations();
    void (async () => {
      const newUser = !isExistingUser();
      const seed: ProviderBootstrapData = {
        settings: {
          id: SETTINGS_RECORD_ID,
          ...loadFromStorage<AppSettingsRecord>('settings', {
            id: SETTINGS_RECORD_ID,
            businessName: newUser ? '' : 'Selam Coffee & Spice',
            ownerName: newUser ? '' : 'Yohannes Tadesse',
            phoneNumber: '',
            address: '',
            businessType: 'Retail',
            businessLogo: '',
            language: 'en',
            currency: 'ETB',
            calendarType: 'auto',
            theme: 'light',
            uiDensity: 'comfortable',
            autoBackupEnabled: false,
            backupFrequency: 'manual',
            currentBusinessId: DEFAULT_BUSINESS_ID,
            businesses: [createBusinessProfile({
              id: DEFAULT_BUSINESS_ID,
              name: newUser ? 'My Business' : 'Selam Coffee & Spice',
              ownerName: newUser ? '' : 'Yohannes Tadesse',
              currency: 'ETB',
            })],
            inventoryCategories: defaultInventoryCategories,
            createdAt: nowIso(),
            updatedAt: nowIso(),
            deletedAt: null,
          }),
          createdAt: nowIso(),
          updatedAt: nowIso(),
          deletedAt: null,
        },
        wallets: loadFromStorage<Wallet[]>('wallets', newUser ? [] : defaultWallets),
        transactions: loadFromStorage<Transaction[]>('transactions', newUser ? [] : defaultTransactions),
        diftarPeople: loadFromStorage<DiftarPerson[]>('diftarPeople', newUser ? [] : defaultPeople),
        debts: loadFromStorage<Debt[]>('debts', newUser ? [] : defaultDebts).map((debt) => ({ ...debt, status: debt.status ?? computeDebtStatus(debt) })),
        goals: loadFromStorage<Goal[]>('goals', []),
        invoices: loadFromStorage<Invoice[]>('invoices', []),
        inventory: loadFromStorage<InventoryItem[]>('inventory', []),
        budgets: loadFromStorage<BudgetEntry[]>('budgets', []),
        zReports: [],
      };
      const snapshot = await dataProvider.initialize(seed);
      const normalizedSettings = normalizeSettingsRecord(snapshot.settings);
      const normalizedWallets = normalizeBusinessEntities(snapshot.wallets, normalizedSettings.currentBusinessId);
      const normalizedTransactions = normalizeBusinessEntities(snapshot.transactions, normalizedSettings.currentBusinessId);
      const normalizedPeople = normalizeBusinessEntities(snapshot.diftarPeople, normalizedSettings.currentBusinessId);
      const normalizedDebts = normalizeBusinessEntities(snapshot.debts.map((debt) => ({ ...debt, status: debt.status ?? computeDebtStatus(debt) })), normalizedSettings.currentBusinessId);
      const normalizedGoals = normalizeBusinessEntities(snapshot.goals, normalizedSettings.currentBusinessId);
      const normalizedInvoices = normalizeBusinessEntities(snapshot.invoices, normalizedSettings.currentBusinessId);
      const normalizedInventory = normalizeBusinessEntities(snapshot.inventory, normalizedSettings.currentBusinessId);
      const normalizedBudgets = normalizeBusinessEntities(snapshot.budgets, normalizedSettings.currentBusinessId);
      const normalizedReports = normalizeBusinessEntities(snapshot.zReports, normalizedSettings.currentBusinessId);

      setSettings(normalizedSettings);
      setWalletsState(normalizedWallets.items);
      setTransactionsState(normalizedTransactions.items);
      setDiftarPeopleState(normalizedPeople.items);
      setDebtsState(normalizedDebts.items);
      setGoalsState(normalizedGoals.items);
      setInvoicesState(normalizedInvoices.items);
      setInventoryState(normalizedInventory.items);
      setBudgetsState(normalizedBudgets.items);
      setZReportsState(normalizedReports.items);
      if (normalizedWallets.changed) await db.wallets.bulkPut(normalizedWallets.items);
      if (normalizedTransactions.changed) await db.transactions.bulkPut(normalizedTransactions.items);
      if (normalizedPeople.changed) await db.diftarPeople.bulkPut(normalizedPeople.items);
      if (normalizedDebts.changed) await db.debts.bulkPut(normalizedDebts.items);
      if (normalizedGoals.changed) await db.goals.bulkPut(normalizedGoals.items);
      if (normalizedInvoices.changed) await db.invoices.bulkPut(normalizedInvoices.items);
      if (normalizedInventory.changed) await db.inventory.bulkPut(normalizedInventory.items);
      if (normalizedBudgets.changed) await db.budgets.bulkPut(normalizedBudgets.items);
      if (normalizedReports.changed) await db.zReports.bulkPut(normalizedReports.items);
      const modeState = await dataProvider.getModeState();
      setSyncState((prev) => ({ ...prev, isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false, cloudConfigured: modeState.cloudConfigured, mode: modeState.mode === 'PRO_MODE' ? 'local+cloud' : 'local-only' }));
      setHydrated(true);
      bootstrappedRef.current = true;
    })();
  }, [dataProvider]);

  useEffect(() => { document.documentElement.classList.toggle('dark', settings.theme === 'dark'); }, [settings.theme]);
  useEffect(() => {
    document.documentElement.dataset.density = settings.uiDensity;
  }, [settings.uiDensity]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    const stop = syncQueue.startAutoSync();
    const offQueue = syncQueue.subscribe((items) => setSyncState((prev) => ({ ...prev, pendingCount: items.length })));
    const offStatus = syncQueue.subscribeStatus((status) => setSyncState((prev) => ({ ...prev, ...status })));
    const onState = () => setSyncState((prev) => ({ ...prev, isOnline: navigator.onLine }));
    if (typeof window !== 'undefined') { window.addEventListener('online', onState); window.addEventListener('offline', onState); }
    return () => { stop(); offQueue(); offStatus(); if (typeof window !== 'undefined') { window.removeEventListener('online', onState); window.removeEventListener('offline', onState); } };
  }, []);
  useEffect(() => {
    if (hydrated && bootstrappedRef.current) {
      saveAutoBackup({
        settings,
        wallets: activeOnly(walletsState),
        transactions: activeOnly(transactionsState),
        diftarPeople: activeOnly(diftarPeopleState),
        debts: activeOnly(debtsState),
        goals: activeOnly(goalsState),
        invoices: activeOnly(invoicesState),
        inventory: activeOnly(inventoryState),
        budgets: activeOnly(budgetsState),
      });
    }
  }, [budgetsState, debtsState, diftarPeopleState, goalsState, hydrated, inventoryState, invoicesState, settings, transactionsState, walletsState]);

  const totalCashOnHand = useMemo(() => calcTotalCashOnHand(wallets), [wallets]);
  const currentMonthTransactions = useMemo(() => filterCurrentMonthTransactions(transactions), [transactions]);
  const totalIncome = useMemo(() => calcTotalIncome(currentMonthTransactions), [currentMonthTransactions]);
  const totalExpense = useMemo(() => calcTotalExpense(currentMonthTransactions), [currentMonthTransactions]);
  const netProfit = useMemo(() => calcNetProfit(totalIncome, totalExpense), [totalIncome, totalExpense]);
  const t = useCallback((key: string) => translations[key]?.[language] ?? key, [language]);
  const formatCurrency = useCallback((amount: number) => `${amount.toLocaleString(getLocaleCode(language), { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${settings.currency}`, [language, settings.currency]);
  const getCategoryName = useCallback((id: string) => getCategoryNameById(id, language), [language]);
  const getCategoryIcon = useCallback((id: string) => getCategoryIconById(id), []);
  const getWalletName = useCallback((id: string) => { const wallet = wallets.find((item) => item.id === id); return !wallet ? id : language === 'am' ? wallet.nameAm : wallet.name; }, [language, wallets]);
  const getOverdueDays = useCallback((debt: Debt) => calcOverdueDays(debt), []);
  const getInventoryCategoryName = useCallback((id: string) => {
    const category = settings.inventoryCategories.find((item) => item.id === id);
    if (!category) return id;
    return language === 'am' ? category.nameAm : category.name;
  }, [language, settings.inventoryCategories]);
  const updateSettings = useCallback((partial: Partial<AppSettings>) => setSettings((prev) => {
    const next = syncSettingsWithCurrentBusiness({ ...prev, ...partial });
    persistSettings(next);
    return next;
  }), [persistSettings]);
  const setLanguageHandler = useCallback((lang: Language) => updateSettings({ language: lang }), [updateSettings]);
  const toggleTheme = useCallback(() => setSettings((prev) => { const next = { ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }; persistSettings(next); return next; }), [persistSettings]);
  const setCalendarType = useCallback((calendarType: CalendarType) => updateSettings({ calendarType }), [updateSettings]);
  const addBusiness = useCallback((business: Pick<BusinessProfile, 'name' | 'ownerName' | 'phoneNumber' | 'address' | 'businessType' | 'currency' | 'logoDataUrl'>) => {
    setSettings((prev) => {
      const nextBusiness = createBusinessProfile({
        name: business.name.trim() || 'New Business',
        ownerName: business.ownerName.trim(),
        phoneNumber: business.phoneNumber.trim(),
        address: business.address.trim(),
        businessType: business.businessType.trim() || 'Retail',
        currency: business.currency,
        logoDataUrl: business.logoDataUrl,
      });
      const next = syncSettingsWithCurrentBusiness({
        ...prev,
        currentBusinessId: nextBusiness.id,
        businessName: nextBusiness.name,
        ownerName: nextBusiness.ownerName,
        phoneNumber: nextBusiness.phoneNumber,
        address: nextBusiness.address,
        businessType: nextBusiness.businessType,
        businessLogo: nextBusiness.logoDataUrl,
        currency: nextBusiness.currency,
        businesses: [...prev.businesses, nextBusiness],
        inventoryCategories: getBusinessCategories(nextBusiness),
      });
      persistSettings(next);
      return next;
    });
  }, [persistSettings]);
  const switchBusiness = useCallback((businessId: string) => {
    setSettings((prev) => {
      const business = prev.businesses.find((item) => item.id === businessId);
      if (!business) return prev;
      const next = syncSettingsWithCurrentBusiness({
        ...prev,
        currentBusinessId: business.id,
        businessName: business.name,
        ownerName: business.ownerName,
        phoneNumber: business.phoneNumber,
        address: business.address,
        businessType: business.businessType,
        businessLogo: business.logoDataUrl,
        currency: business.currency,
        inventoryCategories: getBusinessCategories(business),
      });
      persistSettings(next);
      return next;
    });
  }, [persistSettings]);
  const getResolvedCalendarType = useCallback(() => resolveCalendarType(settings.calendarType, language), [language, settings.calendarType]);
  const formatDate = useCallback((dateStr: string) => formatAppDate(new Date(dateStr), language, settings.calendarType), [language, settings.calendarType]);
  const persistAtomicFinancialMutation = useCallback(async (input: {
    wallets?: Wallet[];
    transaction?: Transaction;
    debt?: Debt;
    invoice?: Invoice;
  }) => {
    const tables = [
      input.wallets ? db.wallets : null,
      input.transaction ? db.transactions : null,
      input.debt ? db.debts : null,
      input.invoice ? db.invoices : null,
    ].filter((table): table is typeof db.wallets => table !== null);

    if (tables.length === 0) return;

    await db.transaction('rw', tables, async () => {
      if (input.wallets) await db.wallets.bulkPut(input.wallets);
      if (input.transaction) await db.transactions.put(input.transaction);
      if (input.debt) await db.debts.put(input.debt);
      if (input.invoice) await db.invoices.put(input.invoice);
    });
  }, []);
  const persistTransactionMutation = useCallback(async (input: {
    wallets: Wallet[];
    transaction?: Transaction;
    deletedTransactionId?: string;
  }) => {
    await db.transaction('rw', [db.wallets, db.transactions], async () => {
      await db.wallets.bulkPut(input.wallets);
      if (input.transaction) await db.transactions.put(input.transaction);
      if (input.deletedTransactionId) {
        const existing = await db.transactions.get(input.deletedTransactionId);
        if (existing) {
          await db.transactions.put({ ...existing, deletedAt: nowIso(), updatedAt: nowIso() });
        }
      }
    });
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, keyof EntityMeta>) => {
    const access = canUserCreateTransaction(accessPolicy, transactions.length);
    if (!access.allowed) return;
    if (!validateTransaction(tx, wallets).valid) return;
    const next = withMeta({ ...tx, businessId: currentBusinessId });

      void (async () => {
        try {
          const mutation = applyTransactionMutation(walletsState, next);
          await persistTransactionMutation({ wallets: mutation.wallets, transaction: next });
          void Promise.all([
            dataProvider.saveItem('transactions', next),
            ...mutation.wallets.map((wallet) => dataProvider.saveItem('wallets', wallet)),
          ]);
          setTransactionsState((prev) => [next, ...prev]);
          setWalletsState(mutation.wallets);
        } catch (error) {
          console.error('[FinancialIntegrity] Failed to add transaction', error);
        }
      })();
    }, [accessPolicy, currentBusinessId, dataProvider, persistTransactionMutation, transactions.length, wallets, walletsState]);
  const editTransaction = useCallback((id: string, updates: Omit<Transaction, keyof EntityMeta>) => {
    const oldTx = transactionsState.find((item) => item.id === id && item.deletedAt === null); if (!oldTx) return;
    if (!validateTransaction(updates, activeOnly(walletsState)).valid) return;
    const next = { ...oldTx, ...updates, updatedAt: nowIso() };

      void (async () => {
        try {
          const reversedWallets = applyTxToWallets(walletsState, oldTx, -1);
          const mutation = applyTransactionMutation(reversedWallets, next);
          await persistTransactionMutation({ wallets: mutation.wallets, transaction: next });
          void Promise.all([
            dataProvider.saveItem('transactions', next),
            ...mutation.wallets.map((wallet) => dataProvider.saveItem('wallets', wallet)),
          ]);
          setWalletsState(mutation.wallets);
          setTransactionsState((prev) => prev.map((item) => item.id === id ? next : item));
        } catch (error) {
          console.error('[FinancialIntegrity] Failed to edit transaction', error);
        }
      })();
    }, [dataProvider, persistTransactionMutation, transactionsState, walletsState]);
  const deleteTransaction = useCallback((id: string) => {
    const tx = transactionsState.find((item) => item.id === id && item.deletedAt === null); if (!tx) return;
      void (async () => {
        try {
          const nextWallets = applyTxToWallets(walletsState, tx, -1);
          await persistTransactionMutation({ wallets: nextWallets, deletedTransactionId: id });
          void Promise.all([
            dataProvider.deleteItem('transactions', id),
            ...nextWallets.map((wallet) => dataProvider.saveItem('wallets', wallet)),
          ]);
          setWalletsState(nextWallets);
          setTransactionsState((prev) => prev.map((item) => item.id === id ? { ...item, deletedAt: nowIso(), updatedAt: nowIso() } : item));
        } catch (error) {
          console.error('[FinancialIntegrity] Failed to delete transaction', error);
        }
      })();
    }, [dataProvider, persistTransactionMutation, transactionsState, walletsState]);
  const getTransaction = useCallback((id: string) => transactions.find((item) => item.id === id), [transactions]);

  const addWallet = useCallback((wallet: Omit<Wallet, keyof EntityMeta>) => {
    const validation = validateWallet(wallet);
    if (!validation.valid) {
      showGuardError('Wallet validation failed', validation.error ?? 'Check wallet details and try again.');
      return;
    }
    const next = withMeta({ ...wallet, businessId: currentBusinessId });
    setWalletsState((prev) => [...prev, next]);
    void dataProvider.saveItem('wallets', next);
  }, [currentBusinessId, dataProvider]);
  const editWallet = useCallback((id: string, updates: Partial<Wallet>) => setWalletsState((prev) => prev.map((wallet) => {
    if (wallet.id !== id) return wallet;
    const next = { ...wallet, ...updates, updatedAt: nowIso() };
    void dataProvider.saveItem('wallets', next);
    return next;
  })), [dataProvider]);
  const deleteWallet = useCallback((id: string) => { if (!canDeleteWallet(id, wallets, transactions).valid) return; setWalletsState((prev) => prev.map((wallet) => wallet.id === id ? { ...wallet, deletedAt: nowIso(), updatedAt: nowIso() } : wallet)); void dataProvider.deleteItem('wallets', id); }, [dataProvider, transactions, wallets]);

  const addDiftarPerson = useCallback((person: Omit<DiftarPerson, keyof EntityMeta>) => { if (!validatePerson(person).valid) return; const next = withMeta({ ...person, businessId: currentBusinessId }); setDiftarPeopleState((prev) => [...prev, next]); void dataProvider.saveItem('diftarPeople', next); }, [currentBusinessId, dataProvider]);
  const editDiftarPerson = useCallback((id: string, updates: Partial<DiftarPerson>) => setDiftarPeopleState((prev) => prev.map((person) => {
    if (person.id !== id) return person;
    const next = { ...person, ...updates, updatedAt: nowIso() };
    void dataProvider.saveItem('diftarPeople', next);
    return next;
  })), [dataProvider]);
  const deleteDiftarPerson = useCallback((id: string) => {
    if (!canDeletePerson(id, debts).valid) return;
    setDiftarPeopleState((prev) => prev.map((person) => person.id === id ? { ...person, deletedAt: nowIso(), updatedAt: nowIso() } : person));
    setDebtsState((prev) => prev.map((debt) => debt.personId === id ? { ...debt, deletedAt: nowIso(), updatedAt: nowIso() } : debt));
    void dataProvider.deleteItem('diftarPeople', id); void Promise.all(debts.filter((debt) => debt.personId === id).map((debt) => dataProvider.deleteItem('debts', debt.id)));
  }, [dataProvider, debts]);

  const addDebt = useCallback((debt: Omit<Debt, keyof EntityMeta | 'payments' | 'status'>) => {
    const candidate = { ...debt, payments: [] };
    if (!validateDebt(candidate).valid) return;
    const next = withMeta({ ...candidate, status: computeDebtStatus(debt), businessId: currentBusinessId });
    setDebtsState((prev) => [...prev, next]);
    void dataProvider.saveItem('debts', next);
  }, [currentBusinessId, dataProvider]);
  const recordPayment = useCallback((debtId: string, payment: Omit<DebtPayment, 'id' | 'linkedTransactionId'>, personType: 'customer' | 'supplier') => {
    const validation = validatePayment(debtId, payment.amount, debts);
    if (!validation.valid) {
      showGuardError('Payment validation failed', validation.error ?? 'Check the payment amount and try again.');
      return;
    }

    const debt = debtsState.find((item) => item.id === debtId && item.deletedAt === null);
    if (!debt) {
      showGuardError('Payment failed', 'The selected debt could not be found.');
      return;
    }

    const person = diftarPeople.find((item) => item.id === debt.personId);
    const linkedTransaction = payment.walletId
      ? withMeta({
          type: personType === 'customer' ? 'income' : 'expense',
          amount: payment.amount,
          categoryId: personType === 'customer' ? 'sc11' : 'sc12',
          walletId: payment.walletId,
          date: payment.date,
          note: payment.note ? `${person?.name || ''} - ${payment.note}` : personType === 'customer' ? `Debt payment from ${person?.name || ''}` : `Debt payment to ${person?.name || ''}`,
          linkedDebtId: debtId,
          businessId: currentBusinessId,
        })
      : undefined;
    const nextPayment: DebtPayment = {
      ...payment,
      id: generateId(),
      linkedTransactionId: linkedTransaction?.id,
    };

    void (async () => {
      try {
        const mutation = applyDebtRepaymentMutation({
          debts: debtsState,
          wallets: walletsState,
          debtId,
          payment: nextPayment,
          linkedTransaction,
          updatedAt: nowIso(),
        });

        await persistAtomicFinancialMutation({
          wallets: linkedTransaction ? mutation.wallets : undefined,
          transaction: linkedTransaction,
          debt: mutation.debt,
        });

        setDebtsState(mutation.debts);
        if (linkedTransaction) {
          setTransactionsState((prev) => [linkedTransaction, ...prev]);
          setWalletsState(mutation.wallets);
        }
      } catch (error) {
        showGuardError('Payment failed', error instanceof Error ? error.message : 'Try again after checking balances.');
        console.error('[FinancialIntegrity] Failed to record debt payment', error);
      }
    })();
  }, [currentBusinessId, debts, debtsState, diftarPeople, persistAtomicFinancialMutation, walletsState]);
  const deleteDebt = useCallback((id: string) => { setDebtsState((prev) => prev.map((debt) => debt.id === id ? { ...debt, deletedAt: nowIso(), updatedAt: nowIso() } : debt)); void dataProvider.deleteItem('debts', id); }, [dataProvider]);

  const addGoal = useCallback((goal: Omit<Goal, keyof EntityMeta | 'currentAmount'>) => {
    const currentAmount = goal.type === 'collection' ? debts.filter((debt) => diftarPeople.find((person) => person.id === debt.personId)?.type === 'customer').reduce((sum, debt) => sum + debt.paidAmount, 0) : goal.type === 'profit' ? netProfit : totalCashOnHand;
    const next = withMeta({ ...goal, currentAmount, businessId: currentBusinessId }); setGoalsState((prev) => [...prev, next]); void dataProvider.saveItem('goals', next);
  }, [currentBusinessId, dataProvider, debts, diftarPeople, netProfit, totalCashOnHand]);
  const editGoal = useCallback((id: string, updates: Partial<Goal>) => setGoalsState((prev) => prev.map((goal) => {
    if (goal.id !== id) return goal;
    const next = { ...goal, ...updates, updatedAt: nowIso() };
    void dataProvider.saveItem('goals', next);
    return next;
  })), [dataProvider]);
  const deleteGoal = useCallback((id: string) => { setGoalsState((prev) => prev.map((goal) => goal.id === id ? { ...goal, deletedAt: nowIso(), updatedAt: nowIso() } : goal)); void dataProvider.deleteItem('goals', id); }, [dataProvider]);
  useEffect(() => {
    setGoalsState((prev) => prev.map((goal) => {
      const currentAmount = goal.type === 'collection' ? debts.filter((debt) => diftarPeople.find((person) => person.id === debt.personId)?.type === 'customer').reduce((sum, debt) => sum + debt.paidAmount, 0) : goal.type === 'profit' ? Math.max(0, netProfit) : totalCashOnHand;
      if (currentAmount === goal.currentAmount) return goal;
      const next = { ...goal, currentAmount, updatedAt: nowIso() };
      void dataProvider.saveItem('goals', next);
      return next;
    }));
  }, [dataProvider, debts, diftarPeople, netProfit, totalCashOnHand]);

  const addInvoice = useCallback((invoice: Omit<Invoice, keyof EntityMeta>) => {
    const access = canUserCreateInvoice(accessPolicy);
    if (!access.allowed) {
      showGuardError('Invoice access restricted', t(access.reasonKey ?? 'invoiceCreateDenied'));
      return;
    }
    const validation = validateInvoice(invoice);
    if (!validation.valid) {
      showGuardError('Invoice validation failed', validation.error ?? 'Check invoice details and try again.');
      return;
    }
    const next = withMeta({ ...invoice, businessId: currentBusinessId }); setInvoicesState((prev) => [...prev, next]); void dataProvider.saveItem('invoices', next);
  }, [accessPolicy, currentBusinessId, dataProvider, t]);
  const markInvoicePaid = useCallback((id: string, walletId: string) => {
    if (!walletId) {
      showGuardError('Invoice payment failed', 'Select a wallet before marking the invoice as paid.');
      return;
    }

    const invoice = invoicesState.find((item) => item.id === id && item.deletedAt === null);
    if (!invoice || invoice.status === 'paid') {
      showGuardError('Invoice payment failed', 'The invoice could not be paid because it is missing or already paid.');
      return;
    }

    const person = diftarPeople.find((item) => item.id === invoice.personId);
    const paymentTransaction = withMeta({
      type: 'income',
      amount: invoice.totalAmount,
      categoryId: 'sc1',
      walletId,
      date: new Date().toISOString().split('T')[0],
      note: `Invoice payment - ${person?.name || ''}`,
      businessId: currentBusinessId,
    });
    const validation = validateTransaction(paymentTransaction, wallets);
    if (!validation.valid) {
      showGuardError('Invoice payment failed', validation.error ?? 'The payment transaction is invalid.');
      return;
    }

    void (async () => {
      try {
        const mutation = applyInvoicePaymentMutation({
          invoices: invoicesState,
          wallets: walletsState,
          invoiceId: id,
          paymentTransaction,
          updatedAt: nowIso(),
        });

        await persistAtomicFinancialMutation({
          wallets: mutation.wallets,
          transaction: paymentTransaction,
          invoice: mutation.invoice,
        });

        setInvoicesState(mutation.invoices);
        setTransactionsState((prev) => [paymentTransaction, ...prev]);
        setWalletsState(mutation.wallets);
      } catch (error) {
        showGuardError('Invoice payment failed', error instanceof Error ? error.message : 'Try again after checking wallet balances.');
        console.error('[FinancialIntegrity] Failed to mark invoice as paid', error);
      }
    })();
  }, [currentBusinessId, diftarPeople, invoicesState, persistAtomicFinancialMutation, wallets, walletsState]);
  const convertInvoiceToDebt = useCallback((id: string) => {
    const invoice = invoicesState.find((item) => item.id === id && item.deletedAt === null); if (!invoice || invoice.status === 'paid') return;
    addDebt({ personId: invoice.personId, description: `Invoice: ${invoice.items.map((item) => item.description).join(', ')}`, amount: invoice.totalAmount, paidAmount: 0, dueDate: invoice.dueDate });
    setInvoicesState((prev) => prev.map((item) => item.id === id ? { ...item, deletedAt: nowIso(), updatedAt: nowIso() } : item)); void dataProvider.deleteItem('invoices', id);
  }, [addDebt, dataProvider, invoicesState]);
  const deleteInvoice = useCallback((id: string) => { setInvoicesState((prev) => prev.map((invoice) => invoice.id === id ? { ...invoice, deletedAt: nowIso(), updatedAt: nowIso() } : invoice)); void dataProvider.deleteItem('invoices', id); }, [dataProvider]);

  const addInventoryItem = useCallback((item: Omit<InventoryItem, keyof EntityMeta | 'movements'>) => {
    const access = canUserCreateInventoryItem(accessPolicy);
    if (!access.allowed) {
      showGuardError('Inventory access restricted', t(access.reasonKey ?? 'inventoryCreateDenied'));
      return;
    }
    const validation = validateInventoryItem(item);
    if (!validation.valid) {
      showGuardError('Product validation failed', validation.error ?? 'Check product details and try again.');
      return;
    }
    const next = withMeta({ ...item, movements: [], businessId: currentBusinessId }); setInventoryState((prev) => [...prev, next]); void dataProvider.saveItem('inventory', next);
  }, [accessPolicy, currentBusinessId, dataProvider, t]);
  const editInventoryItem = useCallback((id: string, updates: Partial<InventoryItem>) => setInventoryState((prev) => prev.map((item) => {
    if (item.id !== id) return item;
    const next = { ...item, ...updates, updatedAt: nowIso() };
    const validation = validateInventoryItem({
      name: next.name,
      nameAm: next.nameAm,
      quantity: next.quantity,
      unitPrice: next.unitPrice,
      sellingPrice: next.sellingPrice,
      unit: next.unit,
      category: next.category,
      lowStockThreshold: next.lowStockThreshold,
      supplier: next.supplier,
      notes: next.notes,
    });
    if (!validation.valid) {
      showGuardError('Product update failed', validation.error ?? 'Check product details and try again.');
      return item;
    }
    void dataProvider.saveItem('inventory', next);
    return next;
  })), [dataProvider]);
  const deleteInventoryItem = useCallback((id: string) => { setInventoryState((prev) => prev.map((item) => item.id === id ? { ...item, deletedAt: nowIso(), updatedAt: nowIso() } : item)); void dataProvider.deleteItem('inventory', id); }, [dataProvider]);
  const addStockMovement = useCallback((itemId: string, movement: Omit<StockMovement, 'id'>) => {
    const validation = validateStockMovement(itemId, movement.type, movement.quantity, inventory);
    if (!validation.valid) {
      showGuardError('Stock movement failed', validation.error ?? 'Check stock quantity and try again.');
      return;
    }
    setInventoryState((prev) => prev.map((item) => {
      if (item.id !== itemId) return item;
      const next = { ...item, quantity: movement.type === 'in' ? item.quantity + movement.quantity : Math.max(0, item.quantity - movement.quantity), movements: [...item.movements, { ...movement, id: generateId() }], updatedAt: nowIso() };
      void dataProvider.saveItem('inventory', next);
      return next;
    }));
  }, [dataProvider, inventory]);
  const addInventoryCategory = useCallback((category: Omit<InventoryCategoryRecord, 'id'>) => {
    if (!category.name.trim()) return;
    const normalizedName = category.name.trim().toLowerCase();
    if (settings.inventoryCategories.some((item) => item.name.trim().toLowerCase() === normalizedName)) return;
    updateSettings({
      inventoryCategories: [...settings.inventoryCategories, {
        id: generateId(),
        name: category.name.trim(),
        nameAm: category.nameAm.trim() || category.name.trim(),
        color: category.color ?? '#16A34A',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }],
    });
  }, [settings.inventoryCategories, updateSettings]);
  const editInventoryCategory = useCallback((id: string, updates: Omit<InventoryCategoryRecord, 'id'>) => {
    if (!updates.name.trim()) return;
    updateSettings({
      inventoryCategories: settings.inventoryCategories.map((category) => category.id === id
        ? { ...category, name: updates.name.trim(), nameAm: updates.nameAm.trim() || updates.name.trim(), color: updates.color ?? category.color, updatedAt: nowIso() }
        : category),
    });
  }, [settings.inventoryCategories, updateSettings]);
  const deleteInventoryCategory = useCallback((id: string) => {
    if (id === 'other') return;
    updateSettings({
      inventoryCategories: settings.inventoryCategories.filter((category) => category.id !== id),
    });
    setInventoryState((prev) => prev.map((item) => {
      if (item.category !== id) return item;
      const next = { ...item, category: 'other', updatedAt: nowIso() };
      void dataProvider.saveItem('inventory', next);
      return next;
    }));
  }, [dataProvider, settings.inventoryCategories, updateSettings]);

  const addBudget = useCallback((budget: Omit<BudgetEntry, keyof EntityMeta>) => {
    const validation = validateBudget(budget);
    if (!validation.valid) {
      showGuardError('Budget validation failed', validation.error ?? 'Check budget details and try again.');
      return;
    }
    const next = withMeta({ ...budget, businessId: currentBusinessId });
    setBudgetsState((prev) => [...prev, next]);
    void dataProvider.saveItem('budgets', next);
  }, [currentBusinessId, dataProvider]);
  const editBudget = useCallback((id: string, updates: Partial<BudgetEntry>) => setBudgetsState((prev) => prev.map((budget) => {
    if (budget.id !== id) return budget;
    const next = { ...budget, ...updates, updatedAt: nowIso() };
    void dataProvider.saveItem('budgets', next);
    return next;
  })), [dataProvider]);
  const deleteBudget = useCallback((id: string) => { setBudgetsState((prev) => prev.map((budget) => budget.id === id ? { ...budget, deletedAt: nowIso(), updatedAt: nowIso() } : budget)); void dataProvider.deleteItem('budgets', id); }, [dataProvider]);

  const closeStore = useCallback((countedCash: number, date = new Date().toISOString().split('T')[0]) => {
    const dayTransactions = transactions.filter((transaction) => transaction.date === date);
    const report = withMeta({ date, totalIncome: dayTransactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0), totalExpense: dayTransactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0), expectedCash: wallets.reduce((sum, wallet) => sum + wallet.balance, 0), countedCash, difference: countedCash - wallets.reduce((sum, wallet) => sum + wallet.balance, 0), businessId: currentBusinessId });
    setZReportsState((prev) => [report, ...prev.filter((item) => item.date !== date)]); void dataProvider.saveItem('zReports', report);
  }, [currentBusinessId, dataProvider, transactions, wallets]);
  const exportDailyCashBook = useCallback((date = new Date().toISOString().split('T')[0]) => {
    const dayTransactions = transactions.filter((transaction) => transaction.date === date);
    void loadPdfExportModule()
      .then(({ exportDailyCashBookPDF }) => exportDailyCashBookPDF({
        title: 'Birrietopia Daily Cash Book',
        date,
        transactions: dayTransactions,
        totalIncome: dayTransactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0),
        totalExpense: dayTransactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
        formatCurrency,
      }))
      .catch((error) => showGuardError('Export failed', error instanceof Error ? error.message : 'Unable to prepare the daily cash book export.'));
  }, [formatCurrency, transactions]);
  const exportMonthlyReport = useCallback((year?: number, month?: number) => {
    const now = new Date(), y = year ?? now.getFullYear(), m = month ?? now.getMonth(), monthly = transactions.filter((transaction) => { const d = new Date(transaction.date); return d.getFullYear() === y && d.getMonth() === m; });
    void loadPdfExportModule()
      .then(({ exportMonthlyReportPDF }) => exportMonthlyReportPDF({
        title: 'Birrietopia Monthly Report',
        monthLabel: formatGregorianDate(new Date(y, m, 1), language, 'LLLL yyyy'),
        totalIncome: monthly.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0),
        totalExpense: monthly.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0),
        totalTransactions: monthly.length,
        formatCurrency,
      }))
      .catch((error) => showGuardError('Export failed', error instanceof Error ? error.message : 'Unable to prepare the monthly report export.'));
  }, [formatCurrency, language, transactions]);
  const exportTransactionList = useCallback(() => {
    void loadPdfExportModule()
      .then(({ exportTransactionListPDF }) => exportTransactionListPDF({
        title: 'Birrietopia Transaction List',
        transactions,
        formatCurrency,
      }))
      .catch((error) => showGuardError('Export failed', error instanceof Error ? error.message : 'Unable to prepare the transaction export.'));
  }, [formatCurrency, transactions]);
  const triggerSync = useCallback(() => { void dataProvider.sync(); }, [dataProvider]);
  const getBudgetSpentByCategory = useCallback((categoryId: string, startDate: string, endDate: string) => calcCategorySpending(transactions, categoryId, startDate, endDate), [transactions]);
  const getActiveBudget = useCallback(() => findActiveBudget(budgets), [budgets]);
  const handleOnboardingComplete = useCallback((data: { businessName: string; ownerName: string; currency: string; language: 'en' | 'am'; wallets: Array<{ name: string; nameAm: string; icon: string; color: string; balance: number }>; }) => {
    const business = createBusinessProfile({
      id: DEFAULT_BUSINESS_ID,
      name: data.businessName,
      ownerName: data.ownerName,
      currency: data.currency,
      inventoryCategories: defaultInventoryCategories,
    });
    const nextSettings = syncSettingsWithCurrentBusiness({
      businessName: business.name,
      ownerName: business.ownerName,
      phoneNumber: '',
      address: '',
      businessType: 'Retail',
      businessLogo: '',
      currency: business.currency,
      language: data.language,
      calendarType: 'auto',
      theme: 'light',
      uiDensity: 'comfortable',
      autoBackupEnabled: false,
      backupFrequency: 'manual',
      currentBusinessId: business.id,
      businesses: [business],
      inventoryCategories: getBusinessCategories(business),
    });
    const nextWallets = data.wallets.map((wallet) => withMeta({ ...wallet, businessId: business.id }));
    setSettings(nextSettings); setWalletsState(nextWallets); persistSettings(nextSettings); void Promise.all(nextWallets.map((wallet) => dataProvider.saveItem('wallets', wallet))); localStorage.setItem(ONBOARDING_DONE_KEY, 'true'); setOnboardingDone(true);
  }, [dataProvider, persistSettings]);

  if (!hydrated) return <div className="min-h-screen bg-background" />;
  if (!onboardingDone && wallets.length === 0) return <OnboardingWizard onComplete={handleOnboardingComplete} />;

  return <AppContext.Provider value={{ settings, wallets, transactions, categories: defaultCategories, diftarPeople, debts, goals, invoices, inventory, inventoryCategories: settings.inventoryCategories, budgets, zReports, language, totalCashOnHand, totalIncome, totalExpense, netProfit, syncState, currentBusiness, updateSettings, setLanguage: setLanguageHandler, addBusiness, switchBusiness, addTransaction, editTransaction, deleteTransaction, getTransaction, addWallet, editWallet, deleteWallet, addDiftarPerson, editDiftarPerson, deleteDiftarPerson, addDebt, recordPayment, deleteDebt, addGoal, editGoal, deleteGoal, addInvoice, markInvoicePaid, convertInvoiceToDebt, deleteInvoice, addInventoryItem, editInventoryItem, deleteInventoryItem, addStockMovement, addInventoryCategory, editInventoryCategory, deleteInventoryCategory, addBudget, editBudget, deleteBudget, closeStore, exportDailyCashBook, exportMonthlyReport, exportTransactionList, triggerSync, getBudgetSpentByCategory, getActiveBudget, toggleTheme, setCalendarType, formatDate, getResolvedCalendarType, t, formatCurrency, getCategoryName, getCategoryIcon, getWalletName, getOverdueDays, getInventoryCategoryName }}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
