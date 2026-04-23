import { db, type SyncQueueEntry } from '@/lib/db';
import { shouldSyncPayloadForBusiness, withRemoteSyncScope } from '@/lib/syncScope';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { SyncOperation } from '@/repositories/BaseRepository';
import { ensureModeConfig } from '@/providers/modeConfig';

const SYNC_KILLSWITCH_ENABLED = true;
const SYNC_DISABLED_MESSAGE = 'Cloud sync is temporarily disabled. Use Cloud Backup instead.';

type QueueListener = (items: SyncQueueEntry[]) => void;
type SyncStatusListener = (status: {
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}) => void;

const listeners = new Set<QueueListener>();
const statusListeners = new Set<SyncStatusListener>();

let isSyncing = false;
let lastSyncAt: string | null = null;
let lastError: string | null = null;

const tableNameMap: Record<string, string> = {
  wallets: 'wallets',
  transactions: 'orders',
  diftarPeople: 'customers',
  debts: 'debts',
  goals: 'goals',
  invoices: 'invoices',
  inventory: 'items',
  budgets: 'budgets',
  zReports: 'sync_events',
  settings: 'settings',
};

async function getCurrentBusinessId(): Promise<string | null> {
  const settings = await db.settings.get('app-settings');
  return settings?.currentBusinessId ?? null;
}

async function emitQueue(): Promise<void> {
  const items = await db.syncQueue.orderBy('updatedAt').toArray();
  listeners.forEach((listener) => listener(items));
}

function emitStatus(): void {
  statusListeners.forEach((listener) =>
    listener({
      isSyncing,
      lastSyncAt,
      lastError,
    })
  );
}

export const syncQueue = {
  async enqueue(operation: SyncOperation, entityType: string, payload: { id: string }): Promise<void> {
    const now = new Date().toISOString();
    await db.syncQueue.put({
      id: `${entityType}:${payload.id}`,
      entityType,
      entityId: payload.id,
      operation,
      payload: payload as Record<string, unknown>,
      retryCount: 0,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    });
    await emitQueue();
  },

  subscribe(listener: QueueListener): () => void {
    listeners.add(listener);
    void emitQueue();
    return () => listeners.delete(listener);
  },

  subscribeStatus(listener: SyncStatusListener): () => void {
    statusListeners.add(listener);
    emitStatus();
    return () => statusListeners.delete(listener);
  },

  async getPendingCount(): Promise<number> {
    return db.syncQueue.count();
  },

  async processQueue(): Promise<void> {
    if (SYNC_KILLSWITCH_ENABLED) {
      lastError = SYNC_DISABLED_MESSAGE;
      emitStatus();
      return;
    }

    if (isSyncing || typeof navigator === 'undefined' || !navigator.onLine || !isSupabaseConfigured()) {
      return;
    }

    isSyncing = true;
    lastError = null;
    emitStatus();

    try {
      const items = await db.syncQueue.orderBy('updatedAt').toArray();
      const currentBusinessId = await getCurrentBusinessId();
      for (const item of items) {
        const remoteTable = tableNameMap[item.entityType];
        if (!remoteTable || !supabase) continue;
        const modeConfig = ensureModeConfig();
        if (!shouldSyncPayloadForBusiness(item.payload, currentBusinessId)) {
          continue;
        }

        const payload = withRemoteSyncScope(item.payload, modeConfig.workspaceId, currentBusinessId);

        const { error } = await supabase.from(remoteTable).upsert(payload, {
          onConflict: 'id',
        });

        if (error) {
          lastError = error.message;
          await db.syncQueue.update(item.id, {
            retryCount: item.retryCount + 1,
            lastError: error.message,
            updatedAt: new Date().toISOString(),
          });
          continue;
        }

        await db.syncQueue.delete(item.id);
      }

      lastSyncAt = new Date().toISOString();
    } finally {
      isSyncing = false;
      await emitQueue();
      emitStatus();
    }
  },

  startAutoSync(): () => void {
    if (SYNC_KILLSWITCH_ENABLED) {
      lastError = SYNC_DISABLED_MESSAGE;
      emitStatus();
      return () => undefined;
    }

    const handleOnline = () => {
      void syncQueue.processQueue();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.setTimeout(() => void syncQueue.processQueue(), 500);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
      }
    };
  },
};
