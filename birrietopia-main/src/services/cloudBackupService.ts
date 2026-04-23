import { db, type AppSettingsRecord, type StoredZReport } from '@/lib/db';
import { buildBusinessScopedSettingsRecord, filterBusinessItems, mergeBusinessScopedSettings } from '@/lib/businessScope';
import { ensureModeConfig } from '@/providers/modeConfig';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { generateId } from '@/lib/storage';
import type { BudgetEntry, Debt, DiftarPerson, Goal, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';

export interface IndexedDbBackupSnapshot {
  id: string;
  createdAt: string;
  schemaVersion: number;
  deviceId: string;
  workspaceId: string;
  backupScope?: 'all-businesses' | 'single-business';
  businessIds?: string[];
  settings: AppSettingsRecord[];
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

interface LegacyBackupShape {
  settings?: AppSettingsRecord | AppSettingsRecord[];
  wallets?: Wallet[];
  transactions?: Transaction[];
  diftarPeople?: DiftarPerson[];
  debts?: Debt[];
  goals?: Goal[];
  invoices?: Invoice[];
  inventory?: InventoryItem[];
  budgets?: BudgetEntry[];
  zReports?: StoredZReport[];
  exportDate?: string;
  createdAt?: string;
  workspaceId?: string;
  schemaVersion?: number;
  id?: string;
  deviceId?: string;
  backupScope?: 'all-businesses' | 'single-business';
  businessIds?: string[];
}

function normalizeBusinessProfiles(settings: AppSettingsRecord[], businessId?: string): AppSettingsRecord[] {
  return settings.map((record) => buildBusinessScopedSettingsRecord(record, businessId));
}

export async function exportIndexedDbSnapshot(options?: { businessId?: string }): Promise<IndexedDbBackupSnapshot> {
  const modeConfig = ensureModeConfig();
  const createdAt = new Date().toISOString();
  const settings = normalizeBusinessProfiles(await db.settings.toArray(), options?.businessId);
  const businessIds = options?.businessId
    ? [options.businessId]
    : (settings[0]?.businesses?.map((business) => business.id) ?? []);

  return {
    id: `backup_${generateId()}`,
    createdAt,
    schemaVersion: 1,
    deviceId: modeConfig.deviceId,
    workspaceId: modeConfig.workspaceId ?? '',
    backupScope: options?.businessId ? 'single-business' : 'all-businesses',
    businessIds,
    settings,
    wallets: options?.businessId ? filterBusinessItems(await db.wallets.toArray(), options.businessId, true) : await db.wallets.toArray(),
    transactions: options?.businessId ? filterBusinessItems(await db.transactions.toArray(), options.businessId, true) : await db.transactions.toArray(),
    diftarPeople: options?.businessId ? filterBusinessItems(await db.diftarPeople.toArray(), options.businessId, true) : await db.diftarPeople.toArray(),
    debts: options?.businessId ? filterBusinessItems(await db.debts.toArray(), options.businessId, true) : await db.debts.toArray(),
    goals: options?.businessId ? filterBusinessItems(await db.goals.toArray(), options.businessId, true) : await db.goals.toArray(),
    invoices: options?.businessId ? filterBusinessItems(await db.invoices.toArray(), options.businessId, true) : await db.invoices.toArray(),
    inventory: options?.businessId ? filterBusinessItems(await db.inventory.toArray(), options.businessId, true) : await db.inventory.toArray(),
    budgets: options?.businessId ? filterBusinessItems(await db.budgets.toArray(), options.businessId, true) : await db.budgets.toArray(),
    zReports: options?.businessId ? filterBusinessItems(await db.zReports.toArray(), options.businessId, true) : await db.zReports.toArray(),
  };
}

export async function uploadIndexedDbBackup(options?: { businessId?: string }): Promise<{ backupId: string; createdAt: string }> {
  if (!isSupabaseConfigured() || !supabase) {
    throw new Error('Supabase is not configured');
  }

  const session = await supabase.auth.getSession();
  const user = session.data.session?.user;
  const modeConfig = ensureModeConfig();

  if (!user) {
    throw new Error('You must sign in before creating a cloud backup');
  }

  if (!modeConfig.workspaceId) {
    throw new Error('Workspace is not configured');
  }

  const snapshot = await exportIndexedDbSnapshot(options);
  const { error } = await supabase.from('backups').insert({
    id: snapshot.id,
    workspace_id: modeConfig.workspaceId,
    business_id: options?.businessId ?? null,
    device_id: modeConfig.deviceId,
    snapshot,
    created_at: snapshot.createdAt,
    updated_at: snapshot.createdAt,
  });

  if (error) {
    throw new Error(error.message);
  }

  return {
    backupId: snapshot.id,
    createdAt: snapshot.createdAt,
  };
}

export function parseIndexedDbBackup(json: string): IndexedDbBackupSnapshot {
  const parsed = JSON.parse(json) as LegacyBackupShape;
  const settings = normalizeSettings(parsed.settings);

  if (settings.length === 0 || !Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
    throw new Error('Invalid backup file');
  }

  const modeConfig = ensureModeConfig();
  const createdAt = parsed.createdAt ?? parsed.exportDate ?? new Date().toISOString();

  return {
    id: parsed.id ?? `backup_${generateId()}`,
    createdAt,
    schemaVersion: parsed.schemaVersion ?? 1,
    deviceId: parsed.deviceId ?? modeConfig.deviceId,
    workspaceId: parsed.workspaceId ?? modeConfig.workspaceId ?? '',
    backupScope: parsed.backupScope ?? 'all-businesses',
    businessIds: parsed.businessIds,
    settings,
    wallets: normalizeEntities(parsed.wallets),
    transactions: normalizeEntities(parsed.transactions),
    diftarPeople: normalizeEntities(parsed.diftarPeople),
    debts: normalizeEntities(parsed.debts),
    goals: normalizeEntities(parsed.goals),
    invoices: normalizeEntities(parsed.invoices),
    inventory: normalizeEntities(parsed.inventory),
    budgets: normalizeEntities(parsed.budgets),
    zReports: normalizeEntities(parsed.zReports),
  };
}

export async function restoreIndexedDbSnapshot(snapshot: IndexedDbBackupSnapshot, options?: { merge?: boolean; businessId?: string }): Promise<void> {
  const settings = normalizeSettings(snapshot.settings);
  const scopedBusinessIds = options?.businessId ? [options.businessId] : snapshot.businessIds ?? settings.flatMap((record) => record.businesses?.map((business) => business.id) ?? []);

  if (settings.length === 0) {
    throw new Error('Backup file does not contain settings');
  }

  if (options?.merge) {
    const incomingSettings = normalizeBusinessProfiles(settings, options.businessId);
    const existingSettings = (await db.settings.toArray())[0];

    await db.transaction(
      'rw',
      db.settings,
      db.wallets,
      db.transactions,
      db.diftarPeople,
      db.debts,
      db.goals,
      db.invoices,
      db.inventory,
      db.budgets,
      db.zReports,
      async () => {
        if (existingSettings) {
          await db.settings.put(mergeBusinessScopedSettings(existingSettings, incomingSettings[0], scopedBusinessIds));
        } else {
          await db.settings.bulkPut(incomingSettings);
        }

        await db.wallets.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.wallets), options.businessId, true) : normalizeEntities(snapshot.wallets));
        await db.transactions.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.transactions), options.businessId, true) : normalizeEntities(snapshot.transactions));
        await db.diftarPeople.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.diftarPeople), options.businessId, true) : normalizeEntities(snapshot.diftarPeople));
        await db.debts.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.debts), options.businessId, true) : normalizeEntities(snapshot.debts));
        await db.goals.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.goals), options.businessId, true) : normalizeEntities(snapshot.goals));
        await db.invoices.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.invoices), options.businessId, true) : normalizeEntities(snapshot.invoices));
        await db.inventory.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.inventory), options.businessId, true) : normalizeEntities(snapshot.inventory));
        await db.budgets.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.budgets), options.businessId, true) : normalizeEntities(snapshot.budgets));
        await db.zReports.bulkPut(options?.businessId ? filterBusinessItems(normalizeEntities(snapshot.zReports), options.businessId, true) : normalizeEntities(snapshot.zReports));
      },
    );

    localStorage.setItem('birrietopia_backup_date', snapshot.createdAt.split('T')[0] ?? snapshot.createdAt);
    return;
  }

  await db.transaction(
    'rw',
    db.settings,
    db.wallets,
    db.transactions,
    db.diftarPeople,
    db.debts,
    db.goals,
    db.invoices,
    db.inventory,
    db.budgets,
    db.zReports,
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.wallets.clear(),
        db.transactions.clear(),
        db.diftarPeople.clear(),
        db.debts.clear(),
        db.goals.clear(),
        db.invoices.clear(),
        db.inventory.clear(),
        db.budgets.clear(),
        db.zReports.clear(),
      ]);

      await db.settings.bulkPut(normalizeBusinessProfiles(settings, options?.businessId));
      await db.wallets.bulkPut(normalizeEntities(snapshot.wallets));
      await db.transactions.bulkPut(normalizeEntities(snapshot.transactions));
      await db.diftarPeople.bulkPut(normalizeEntities(snapshot.diftarPeople));
      await db.debts.bulkPut(normalizeEntities(snapshot.debts));
      await db.goals.bulkPut(normalizeEntities(snapshot.goals));
      await db.invoices.bulkPut(normalizeEntities(snapshot.invoices));
      await db.inventory.bulkPut(normalizeEntities(snapshot.inventory));
      await db.budgets.bulkPut(normalizeEntities(snapshot.budgets));
      await db.zReports.bulkPut(normalizeEntities(snapshot.zReports));
    },
  );

  localStorage.setItem('birrietopia_backup_date', snapshot.createdAt.split('T')[0] ?? snapshot.createdAt);
}

function normalizeSettings(settings: LegacyBackupShape['settings']): AppSettingsRecord[] {
  if (!settings) return [];

  if (Array.isArray(settings)) {
    return settings.map((item) => ({
      ...item,
      id: item.id ?? 'app-settings',
      createdAt: item.createdAt ?? new Date().toISOString(),
      updatedAt: item.updatedAt ?? item.createdAt ?? new Date().toISOString(),
      deletedAt: item.deletedAt ?? null,
    }));
  }

  return [{
    ...settings,
    id: settings.id ?? 'app-settings',
    createdAt: settings.createdAt ?? new Date().toISOString(),
    updatedAt: settings.updatedAt ?? settings.createdAt ?? new Date().toISOString(),
    deletedAt: settings.deletedAt ?? null,
  }];
}

function normalizeEntities<T extends { createdAt?: string; updatedAt?: string; deletedAt?: string | null }>(items?: T[]): T[] {
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    ...item,
    createdAt: item.createdAt ?? new Date().toISOString(),
    updatedAt: item.updatedAt ?? item.createdAt ?? new Date().toISOString(),
    deletedAt: item.deletedAt ?? null,
  }));
}
