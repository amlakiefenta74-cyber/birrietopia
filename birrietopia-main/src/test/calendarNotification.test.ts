import { describe, expect, it } from 'vitest';
import { formatAppDate, resolveCalendarType } from '@/services/calendarService';
import { buildNotifications } from '@/notifications/notificationService';

describe('calendarService', () => {
  it('resolves auto calendar from language', () => {
    expect(resolveCalendarType('auto', 'am')).toBe('ethiopian');
    expect(resolveCalendarType('auto', 'en')).toBe('gregorian');
  });

  it('formats app dates for both calendar modes', () => {
    expect(formatAppDate(new Date('2026-04-16'), 'en', 'gregorian')).toContain('2026');
    expect(formatAppDate(new Date('2026-04-16'), 'am', 'ethiopian')).toBeTruthy();
  });
});

describe('notificationService', () => {
  it('creates inventory, debt, backup, and sync notifications', () => {
    const notifications = buildNotifications({
      debts: [{
        id: 'debt-1',
        personId: 'person-1',
        description: 'Test debt',
        amount: 100,
        paidAmount: 20,
        dueDate: '2026-04-10',
        payments: [],
        status: 'partial',
        createdAt: '2026-04-01',
        updatedAt: '2026-04-01',
        deletedAt: null,
      }],
      diftarPeople: [{
        id: 'person-1',
        name: 'Abel',
        phone: '0911000000',
        type: 'customer',
        createdAt: '2026-04-01',
        updatedAt: '2026-04-01',
        deletedAt: null,
      }],
      inventory: [{
        id: 'item-1',
        name: 'Coca Cola',
        nameAm: 'ኮካ ኮላ',
        quantity: 2,
        unitPrice: 10,
        sellingPrice: 12,
        unit: 'pcs',
        category: 'beverage',
        lowStockThreshold: 5,
        supplier: '',
        notes: '',
        movements: [],
        createdAt: '2026-04-01',
        updatedAt: '2026-04-01',
        deletedAt: null,
      }],
      invoices: [],
      syncState: {
        isOnline: true,
        isSyncing: false,
        pendingCount: 2,
        lastSyncAt: '2026-04-16T08:00:00.000Z',
        lastError: null,
        cloudConfigured: true,
        mode: 'local+cloud',
      },
      isPro: true,
      lastBackupAt: null,
    });

    expect(notifications.some((item) => item.title === 'Low Stock Alert')).toBe(true);
    expect(notifications.some((item) => item.title === 'Debt Due Reminder')).toBe(true);
    expect(notifications.some((item) => item.title === 'Backup Reminder')).toBe(true);
    expect(notifications.some((item) => item.title === 'Sync Status')).toBe(true);
  });
});
