import type { Debt, DiftarPerson, InventoryItem, Invoice, SyncState } from '@/context/AppContext';

export type AppNotificationType = 'system' | 'financial' | 'inventory' | 'sync';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: AppNotificationType;
  readStatus: boolean;
  createdAt: string;
}

interface NotificationSourceInput {
  debts: Debt[];
  diftarPeople: DiftarPerson[];
  inventory: InventoryItem[];
  invoices: Invoice[];
  syncState: SyncState;
  isPro: boolean;
  lastBackupAt: string | null;
}

function createNotificationId(prefix: string, entityId: string): string {
  return `${prefix}:${entityId}`;
}

export function buildNotifications(input: NotificationSourceInput): AppNotification[] {
  const notifications: AppNotification[] = [];
  const today = new Date();

  input.inventory
    .filter((item) => item.quantity <= item.lowStockThreshold)
    .forEach((item) => {
      notifications.push({
        id: createNotificationId('inventory-low', item.id),
        title: 'Low Stock Alert',
        message: `Product ${item.name} is low in stock`,
        type: 'inventory',
        readStatus: false,
        createdAt: item.updatedAt,
      });
    });

  input.debts
    .filter((debt) => debt.amount > debt.paidAmount && debt.dueDate)
    .filter((debt) => new Date(debt.dueDate as string) <= today)
    .forEach((debt) => {
      const person = input.diftarPeople.find((item) => item.id === debt.personId);
      notifications.push({
        id: createNotificationId('debt-due', debt.id),
        title: 'Debt Due Reminder',
        message: `${person?.name ?? 'A customer'} has unpaid debt`,
        type: 'financial',
        readStatus: false,
        createdAt: debt.dueDate as string,
      });
    });

  input.invoices
    .filter((invoice) => invoice.status !== 'paid' && invoice.dueDate)
    .filter((invoice) => new Date(invoice.dueDate as string) <= today)
    .forEach((invoice) => {
      notifications.push({
        id: createNotificationId('invoice-due', invoice.id),
        title: 'Invoice Due Reminder',
        message: `Invoice for ${invoice.totalAmount.toLocaleString()} is due`,
        type: 'financial',
        readStatus: false,
        createdAt: invoice.dueDate as string,
      });
    });

  if (!input.lastBackupAt || isBackupStale(input.lastBackupAt)) {
    notifications.push({
      id: 'backup-reminder',
      title: 'Backup Reminder',
      message: 'Backup recommended',
      type: 'system',
      readStatus: false,
      createdAt: input.lastBackupAt ?? today.toISOString(),
    });
  }

  if (input.isPro && input.syncState.lastError) {
    notifications.push({
      id: 'sync-error',
      title: 'Sync Status',
      message: input.syncState.lastError,
      type: 'sync',
      readStatus: false,
      createdAt: input.syncState.lastSyncAt ?? today.toISOString(),
    });
  }

  if (input.isPro && input.syncState.pendingCount > 0 && !input.syncState.lastError) {
    notifications.push({
      id: 'sync-pending',
      title: 'Sync Status',
      message: `${input.syncState.pendingCount} item(s) waiting to sync`,
      type: 'sync',
      readStatus: false,
      createdAt: input.syncState.lastSyncAt ?? today.toISOString(),
    });
  }

  return notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

function isBackupStale(lastBackupAt: string): boolean {
  const last = new Date(lastBackupAt);
  const now = new Date();
  return now.getTime() - last.getTime() > 3 * 24 * 60 * 60 * 1000;
}
