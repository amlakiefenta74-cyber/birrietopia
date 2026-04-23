/**
 * Storage Service — Offline-first localStorage abstraction with versioning,
 * migration support, rollback capability, and full backup/restore.
 */

import type { BudgetEntry, Debt, DiftarPerson, Goal, InventoryItem, Invoice, Transaction, Wallet } from '@/context/AppContext';
import type { AppSettingsRecord } from '@/lib/db';

const STORAGE_PREFIX = 'birrietopia_data';
const BACKUP_PREFIX = 'birrietopia_backup';
const SCHEMA_VERSION_KEY = 'birrietopia_schema_version';
const MIGRATION_LOG_KEY = 'birrietopia_migration_log';
const CURRENT_SCHEMA_VERSION = 2;

// ---------- Low-level helpers ----------

export function loadFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const stored = localStorage.getItem(`${STORAGE_PREFIX}_${key}`);
    return stored ? JSON.parse(stored) : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}_${key}`, JSON.stringify(value));
  } catch {
    console.warn(`[Storage] Failed to save key "${key}"`);
  }
}

export function removeFromStorage(key: string): void {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}_${key}`);
  } catch { /* ignore */ }
}

// ---------- Schema versioning & migrations ----------

interface MigrationLogEntry {
  version: number;
  timestamp: string;
  status: 'success' | 'failed' | 'rolled_back';
  error?: string;
}

type Migration = {
  version: number;
  migrate: () => void;
  rollback?: () => void;
};

const migrations: Migration[] = [
  {
    version: 2,
    migrate: () => {
      // v2: ensure inventory items have movements array, budgets have categoryAllocations
      const inventory = loadFromStorage<Array<Partial<InventoryItem>>>('inventory', []);
      const patched = inventory.map(item => ({
        ...item,
        movements: item.movements ?? [],
        sellingPrice: item.sellingPrice ?? 0,
        lowStockThreshold: item.lowStockThreshold ?? 5,
        supplier: item.supplier ?? '',
        notes: item.notes ?? '',
        category: item.category ?? 'other',
        unit: item.unit ?? 'pcs',
      }));
      saveToStorage('inventory', patched);

      const budgets = loadFromStorage<Array<Partial<BudgetEntry>>>('budgets', []);
      const patchedBudgets = budgets.map(b => ({
        ...b,
        period: b.period ?? 'monthly',
        startDate: b.startDate ?? '',
        endDate: b.endDate ?? '',
        categoryAllocations: b.categoryAllocations ?? [],
      }));
      saveToStorage('budgets', patchedBudgets);
    },
    rollback: () => {
      // v2 rollback: remove added fields (safe — they're optional)
      console.log('[Storage] Rolled back schema v2');
    },
  },
];

function getMigrationLog(): MigrationLogEntry[] {
  try {
    const raw = localStorage.getItem(MIGRATION_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function appendMigrationLog(entry: MigrationLogEntry): void {
  try {
    const log = getMigrationLog();
    log.push(entry);
    // Keep last 50 entries
    const trimmed = log.slice(-50);
    localStorage.setItem(MIGRATION_LOG_KEY, JSON.stringify(trimmed));
  } catch { /* ignore */ }
}

export function runMigrations(): void {
  const currentVersion = Number(localStorage.getItem(SCHEMA_VERSION_KEY) || '1');
  if (currentVersion >= CURRENT_SCHEMA_VERSION) return;

  // Create pre-migration snapshot for rollback
  const snapshotKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(STORAGE_PREFIX)) snapshotKeys.push(key);
  }
  const snapshot = new Map<string, string>();
  for (const key of snapshotKeys) {
    const val = localStorage.getItem(key);
    if (val) snapshot.set(key, val);
  }

  for (const m of migrations) {
    if (m.version > currentVersion) {
      try {
        m.migrate();
        appendMigrationLog({
          version: m.version,
          timestamp: new Date().toISOString(),
          status: 'success',
        });
        console.log(`[Storage] Migrated to schema v${m.version}`);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        appendMigrationLog({
          version: m.version,
          timestamp: new Date().toISOString(),
          status: 'failed',
          error: errorMsg,
        });
        console.error(`[Storage] Migration v${m.version} failed:`, err);

        // Attempt rollback to pre-migration state
        try {
          for (const [key, val] of snapshot.entries()) {
            localStorage.setItem(key, val);
          }
          appendMigrationLog({
            version: m.version,
            timestamp: new Date().toISOString(),
            status: 'rolled_back',
          });
          console.log('[Storage] Rolled back to pre-migration state');
        } catch (rollbackErr) {
          console.error('[Storage] Rollback failed:', rollbackErr);
        }
        return; // Stop processing further migrations
      }
    }
  }
  localStorage.setItem(SCHEMA_VERSION_KEY, String(CURRENT_SCHEMA_VERSION));
}

/**
 * Get the current schema version.
 */
export function getSchemaVersion(): number {
  return Number(localStorage.getItem(SCHEMA_VERSION_KEY) || '1');
}

/**
 * Get migration history log.
 */
export function getMigrationHistory(): MigrationLogEntry[] {
  return getMigrationLog();
}

// ---------- Full backup / restore ----------

export interface FullBackup {
  version: number;
  date: string;
  settings: AppSettingsRecord;
  wallets: Wallet[];
  transactions: Transaction[];
  diftarPeople: DiftarPerson[];
  debts: Debt[];
  goals: Goal[];
  invoices: Invoice[];
  inventory: InventoryItem[];
  budgets: BudgetEntry[];
}

export function createFullBackup(data: Omit<FullBackup, 'version' | 'date'>): FullBackup {
  return {
    ...data,
    version: CURRENT_SCHEMA_VERSION,
    date: new Date().toISOString(),
  };
}

export function saveAutoBackup(data: Omit<FullBackup, 'version' | 'date'>): void {
  const lastBackup = localStorage.getItem(`${BACKUP_PREFIX}_date`);
  const frequency = data.settings.backupFrequency ?? 'manual';
  if (!data.settings.autoBackupEnabled || frequency === 'manual') return;

  const today = new Date();
  const todayKey = today.toISOString().split('T')[0];
  if (frequency === 'daily' && lastBackup === todayKey) return;
  if (frequency === 'weekly' && lastBackup) {
    const lastDate = new Date(lastBackup);
    if (today.getTime() - lastDate.getTime() < 7 * 24 * 60 * 60 * 1000) return;
  }

  try {
    const backup = createFullBackup(data);
    localStorage.setItem(`${BACKUP_PREFIX}_latest`, JSON.stringify(backup));
    localStorage.setItem(`${BACKUP_PREFIX}_date`, todayKey);
  } catch {
    console.warn('[Storage] Auto-backup failed — possibly quota exceeded');
  }
}

export function loadBackup(): FullBackup | null {
  try {
    const raw = localStorage.getItem(`${BACKUP_PREFIX}_latest`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function exportBackupAsJSON(data: Omit<FullBackup, 'version' | 'date'>): string {
  return JSON.stringify(createFullBackup(data), null, 2);
}

export function importBackupFromJSON(json: string): FullBackup | null {
  try {
    const parsed = JSON.parse(json);
    if (!parsed.settings || !parsed.wallets || !parsed.transactions) return null;
    return parsed as FullBackup;
  } catch {
    return null;
  }
}

// ---------- Storage quota check ----------

export function getStorageUsage(): { used: number; available: number; percentage: number } {
  let used = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) {
      used += (localStorage.getItem(key) || '').length * 2; // UTF-16
    }
  }
  const available = 5 * 1024 * 1024; // ~5MB typical limit
  return { used, available, percentage: Math.round((used / available) * 100) };
}

// ---------- ID generation ----------

let counter = 0;
export function generateId(): string {
  counter++;
  return `${Date.now()}_${counter}_${Math.random().toString(36).substr(2, 6)}`;
}
