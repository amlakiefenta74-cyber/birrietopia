import Dexie, { type Table } from 'dexie';
import type { BudgetEntry, BusinessProfile, Debt, DiftarPerson, Goal, InventoryCategoryRecord, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';

export interface SyncQueueEntry {
  id: string;
  entityType: string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: Record<string, unknown>;
  retryCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettingsRecord {
  id: string;
  businessName: string;
  ownerName: string;
  phoneNumber?: string;
  address?: string;
  businessType?: string;
  businessLogo?: string;
  language: 'en' | 'am';
  currency: string;
  calendarType: 'gregorian' | 'ethiopian' | 'auto';
  theme: 'light' | 'dark';
  uiDensity?: 'comfortable' | 'compact';
  autoBackupEnabled?: boolean;
  backupFrequency?: 'manual' | 'daily' | 'weekly';
  currentBusinessId?: string;
  businesses?: BusinessProfile[];
  inventoryCategories?: InventoryCategoryRecord[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface StoredZReport {
  id: string;
  date: string;
  totalIncome: number;
  totalExpense: number;
  expectedCash: number;
  countedCash: number;
  difference: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export class BirrietopiaDB extends Dexie {
  settings!: Table<AppSettingsRecord, string>;
  wallets!: Table<Wallet, string>;
  transactions!: Table<Transaction, string>;
  diftarPeople!: Table<DiftarPerson, string>;
  debts!: Table<Debt, string>;
  goals!: Table<Goal, string>;
  invoices!: Table<Invoice, string>;
  inventory!: Table<InventoryItem, string>;
  budgets!: Table<BudgetEntry, string>;
  zReports!: Table<StoredZReport, string>;
  syncQueue!: Table<SyncQueueEntry, string>;

  constructor() {
    super('birrietopia');

    this.version(1).stores({
      settings: 'id, updatedAt',
      wallets: 'id, updatedAt, deletedAt',
      transactions: 'id, date, updatedAt, deletedAt, linkedDebtId',
      diftarPeople: 'id, updatedAt, deletedAt',
      debts: 'id, personId, updatedAt, deletedAt, status',
      goals: 'id, updatedAt, deletedAt',
      invoices: 'id, personId, updatedAt, deletedAt, status',
      inventory: 'id, updatedAt, deletedAt, category',
      budgets: 'id, updatedAt, deletedAt, period',
      zReports: 'id, date, updatedAt, deletedAt',
      syncQueue: 'id, entityType, entityId, updatedAt',
    });

    this.version(2).stores({
      settings: 'id, updatedAt, currentBusinessId',
      wallets: 'id, businessId, updatedAt, deletedAt',
      transactions: 'id, businessId, date, updatedAt, deletedAt, linkedDebtId',
      diftarPeople: 'id, businessId, updatedAt, deletedAt',
      debts: 'id, businessId, personId, updatedAt, deletedAt, status',
      goals: 'id, businessId, updatedAt, deletedAt',
      invoices: 'id, businessId, personId, updatedAt, deletedAt, status',
      inventory: 'id, businessId, updatedAt, deletedAt, category',
      budgets: 'id, businessId, updatedAt, deletedAt, period',
      zReports: 'id, businessId, date, updatedAt, deletedAt',
      syncQueue: 'id, entityType, entityId, updatedAt',
    });
  }
}

export const db = new BirrietopiaDB();
