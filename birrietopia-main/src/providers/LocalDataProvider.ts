import { db, type AppSettingsRecord, type StoredZReport } from '@/lib/db';
import { loadFromStorage } from '@/lib/storage';
import { DexieRepository } from '@/repositories/BaseRepository';
import { syncQueue } from '@/sync/syncQueue';
import type { DataProvider, EntityMap, EntityName, ProviderBootstrapData, ProviderModeState, ProviderSnapshot, UpgradeToProInput } from '@/providers/DataProvider';
import { ensureModeConfig, saveModeConfig } from '@/providers/modeConfig';
import type { BudgetEntry, Debt, DiftarPerson, Goal, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';

const SETTINGS_RECORD_ID = 'app-settings';
const IDB_MIGRATION_KEY = 'birrietopia_idb_migrated_v2';
const LEGACY_STORAGE_KEYS = ['settings', 'wallets', 'transactions', 'diftarPeople', 'debts', 'goals', 'invoices', 'inventory', 'budgets'];

export class LocalDataProvider implements DataProvider {
  readonly mode = 'FREE_MODE' as const;

  protected settingsRepo = new DexieRepository<AppSettingsRecord>({ entityType: 'settings', table: db.settings, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue });
  protected repositories: { [K in EntityName]: DexieRepository<EntityMap[K]> } = {
    wallets: new DexieRepository<Wallet>({ entityType: 'wallets', table: db.wallets, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    transactions: new DexieRepository<Transaction>({ entityType: 'transactions', table: db.transactions, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    diftarPeople: new DexieRepository<DiftarPerson>({ entityType: 'diftarPeople', table: db.diftarPeople, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    debts: new DexieRepository<Debt>({ entityType: 'debts', table: db.debts, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    goals: new DexieRepository<Goal>({ entityType: 'goals', table: db.goals, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    invoices: new DexieRepository<Invoice>({ entityType: 'invoices', table: db.invoices, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    inventory: new DexieRepository<InventoryItem>({ entityType: 'inventory', table: db.inventory, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    budgets: new DexieRepository<BudgetEntry>({ entityType: 'budgets', table: db.budgets, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
    zReports: new DexieRepository<StoredZReport>({ entityType: 'zReports', table: db.zReports, getContext: () => ({ userStatus: 'FREE', syncEnabled: false }), syncQueue }),
  };

  async initialize(seed: ProviderBootstrapData): Promise<ProviderSnapshot> {
    ensureModeConfig();
    await this.migrateLocalStorageIfNeeded(seed);
    const settings = await this.getSettings();
    return {
      settings: settings ?? seed.settings,
      wallets: await this.getItems('wallets', { includeDeleted: true }),
      transactions: await this.getItems('transactions', { includeDeleted: true }),
      diftarPeople: await this.getItems('diftarPeople', { includeDeleted: true }),
      debts: await this.getItems('debts', { includeDeleted: true }),
      goals: await this.getItems('goals', { includeDeleted: true }),
      invoices: await this.getItems('invoices', { includeDeleted: true }),
      inventory: await this.getItems('inventory', { includeDeleted: true }),
      budgets: await this.getItems('budgets', { includeDeleted: true }),
      zReports: await this.getItems('zReports', { includeDeleted: true }),
    };
  }

  async getModeState(): Promise<ProviderModeState> {
    const config = ensureModeConfig();
    return {
      ...config,
      mode: 'FREE_MODE',
      syncEnabled: false,
      authEnabled: false,
      cloudConfigured: false,
      isAuthenticated: false,
      userId: null,
      userEmail: null,
    };
  }

  getItems<K extends EntityName>(entity: K, options?: { includeDeleted?: boolean }): Promise<EntityMap[K][]> {
    return this.repositories[entity].getAll(options?.includeDeleted);
  }

  async saveItem<K extends EntityName>(entity: K, item: EntityMap[K]): Promise<void> {
    await this.repositories[entity].put(item);
  }

  deleteItem<K extends EntityName>(entity: K, id: string): Promise<EntityMap[K] | undefined> {
    return this.repositories[entity].remove(id);
  }

  saveSettings(settings: AppSettingsRecord): Promise<void> {
    return this.settingsRepo.put({ ...settings, id: SETTINGS_RECORD_ID });
  }

  getSettings(): Promise<AppSettingsRecord | null> {
    return db.settings.get(SETTINGS_RECORD_ID).then((value) => value ?? null);
  }

  async sync(): Promise<void> {
    return;
  }

  async upgradeToPro(input: UpgradeToProInput): Promise<ProviderModeState> {
    const next = saveModeConfig({
      mode: 'PRO_MODE',
      licenseTier: 'pro',
      licenseKey: input.licenseKey ?? 'manual-pro',
      workspaceId: input.workspaceName ? `workspace_${input.workspaceName.toLowerCase().replace(/\s+/g, '_')}` : ensureModeConfig().workspaceId ?? `workspace_${ensureModeConfig().deviceId}`,
    });

    return {
      ...next,
      syncEnabled: false,
      authEnabled: true,
      cloudConfigured: false,
      isAuthenticated: false,
      userId: null,
      userEmail: null,
    };
  }

  protected async migrateLocalStorageIfNeeded(seed: ProviderBootstrapData): Promise<void> {
    if (localStorage.getItem(IDB_MIGRATION_KEY) === 'true') return;
    if ((await db.settings.count()) > 0 || (await db.wallets.count()) > 0) {
      LEGACY_STORAGE_KEYS.forEach((key) => {
        localStorage.removeItem(`birrietopia_data_${key}`);
      });
      localStorage.setItem(IDB_MIGRATION_KEY, 'true');
      return;
    }

    const settings = loadFromStorage<AppSettingsRecord>('settings', seed.settings);
    await this.saveSettings({ ...seed.settings, ...settings, id: SETTINGS_RECORD_ID });
    const normalize = <T extends { id: string; createdAt?: string; updatedAt?: string; deletedAt?: string | null }>(items: T[]) =>
      items.map((item) => ({
        ...item,
        createdAt: item.createdAt ?? new Date().toISOString(),
        updatedAt: item.updatedAt ?? item.createdAt ?? new Date().toISOString(),
        deletedAt: item.deletedAt ?? null,
      }));

    await Promise.all([
      this.repositories.wallets.bulkPut(normalize(loadFromStorage<Wallet[]>('wallets', seed.wallets))),
      this.repositories.transactions.bulkPut(normalize(loadFromStorage<Transaction[]>('transactions', seed.transactions))),
      this.repositories.diftarPeople.bulkPut(normalize(loadFromStorage<DiftarPerson[]>('diftarPeople', seed.diftarPeople))),
      this.repositories.debts.bulkPut(normalize(loadFromStorage<Debt[]>('debts', seed.debts))),
      this.repositories.goals.bulkPut(normalize(loadFromStorage<Goal[]>('goals', seed.goals))),
      this.repositories.invoices.bulkPut(normalize(loadFromStorage<Invoice[]>('invoices', seed.invoices))),
      this.repositories.inventory.bulkPut(normalize(loadFromStorage<InventoryItem[]>('inventory', seed.inventory))),
      this.repositories.budgets.bulkPut(normalize(loadFromStorage<BudgetEntry[]>('budgets', seed.budgets))),
      this.repositories.zReports.bulkPut(seed.zReports),
    ]);

    LEGACY_STORAGE_KEYS.forEach((key) => {
      localStorage.removeItem(`birrietopia_data_${key}`);
    });
    localStorage.setItem(IDB_MIGRATION_KEY, 'true');
  }
}
