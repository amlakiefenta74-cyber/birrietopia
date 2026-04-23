import type { AppSettingsRecord, StoredZReport } from '@/lib/db';
import type { BudgetEntry, Debt, DiftarPerson, Goal, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';
import type { ModeConfig, ProviderMode } from '@/providers/modeConfig';

export type EntityName =
  | 'wallets'
  | 'transactions'
  | 'diftarPeople'
  | 'debts'
  | 'goals'
  | 'invoices'
  | 'inventory'
  | 'budgets'
  | 'zReports';

export interface EntityMap {
  wallets: Wallet;
  transactions: Transaction;
  diftarPeople: DiftarPerson;
  debts: Debt;
  goals: Goal;
  invoices: Invoice;
  inventory: InventoryItem;
  budgets: BudgetEntry;
  zReports: StoredZReport;
}

export interface ProviderBootstrapData {
  settings: AppSettingsRecord;
  wallets: Wallet[];
  transactions: Transaction[];
  diftarPeople: DiftarPerson[];
  debts: Debt[];
  goals: Goal[];
  invoices: Invoice[];
  inventory: InventoryItem[];
  budgets: BudgetEntry[];
  zReports: StoredZReport[];
}

export type ProviderSnapshot = ProviderBootstrapData;

export interface ProviderModeState extends ModeConfig {
  syncEnabled: boolean;
  authEnabled: boolean;
  cloudConfigured: boolean;
  isAuthenticated: boolean;
  userId: string | null;
  userEmail: string | null;
}

export interface UpgradeToProInput {
  licenseKey?: string;
  workspaceName?: string;
  ownerName?: string;
}

export interface SignInInput {
  email: string;
  password?: string;
  name?: string;
  mode: 'login' | 'signup';
}

export interface DataProvider {
  readonly mode: ProviderMode;
  initialize(seed: ProviderBootstrapData): Promise<ProviderSnapshot>;
  getModeState(): Promise<ProviderModeState>;
  getItems<K extends EntityName>(entity: K, options?: { includeDeleted?: boolean }): Promise<EntityMap[K][]>;
  saveItem<K extends EntityName>(entity: K, item: EntityMap[K]): Promise<void>;
  deleteItem<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | undefined>;
  saveSettings(settings: AppSettingsRecord): Promise<void>;
  getSettings(): Promise<AppSettingsRecord | null>;
  sync(): Promise<void>;
  upgradeToPro(input: UpgradeToProInput): Promise<ProviderModeState>;
  signIn?(input: SignInInput): Promise<ProviderModeState>;
  sendMagicLink?(email: string): Promise<void>;
  signOut?(): Promise<void>;
}
