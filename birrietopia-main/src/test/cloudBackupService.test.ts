import { beforeEach, describe, expect, it, vi } from 'vitest';

type MockRow = { id: string; [key: string]: unknown };
type MockTable<T extends MockRow> = {
  toArray: () => Promise<T[]>;
  get: (id: string) => Promise<T | undefined>;
  put: (value: T) => Promise<void>;
  bulkPut: (values: T[]) => Promise<void>;
  clear: () => Promise<void>;
};

function createTable<T extends MockRow>(): MockTable<T> {
  let rows: T[] = [];
  return {
    toArray: async () => [...rows],
    get: async (id: string) => rows.find((row) => row.id === id),
    put: async (value: T) => {
      rows = rows.filter((row) => row.id !== value.id);
      rows.push(value);
    },
    bulkPut: async (values: T[]) => {
      values.forEach((value) => {
        rows = rows.filter((row) => row.id !== value.id);
        rows.push(value);
      });
    },
    clear: async () => {
      rows = [];
    },
  };
}

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    settings: createTable<MockRow>(),
    wallets: createTable<MockRow>(),
    transactions: createTable<MockRow>(),
    diftarPeople: createTable<MockRow>(),
    debts: createTable<MockRow>(),
    goals: createTable<MockRow>(),
    invoices: createTable<MockRow>(),
    inventory: createTable<MockRow>(),
    budgets: createTable<MockRow>(),
    zReports: createTable<MockRow>(),
    transaction: async (_mode: string, ...args: unknown[]) => {
      const callback = args[args.length - 1] as () => Promise<void>;
      await callback();
    },
  },
}));

vi.mock('@/lib/db', () => ({ db: mockDb }));
vi.mock('@/providers/modeConfig', () => ({ ensureModeConfig: () => ({ deviceId: 'device-1', workspaceId: 'workspace-1' }) }));

import { exportIndexedDbSnapshot, parseIndexedDbBackup, restoreIndexedDbSnapshot } from '@/services/cloudBackupService';

describe('cloudBackupService', () => {
  beforeEach(async () => {
    localStorage.clear();
    await Promise.all([
      mockDb.settings.clear(),
      mockDb.wallets.clear(),
      mockDb.transactions.clear(),
      mockDb.diftarPeople.clear(),
      mockDb.debts.clear(),
      mockDb.goals.clear(),
      mockDb.invoices.clear(),
      mockDb.inventory.clear(),
      mockDb.budgets.clear(),
      mockDb.zReports.clear(),
    ]);
  });

  it('parses the full indexeddb backup shape', () => {
    const snapshot = parseIndexedDbBackup(JSON.stringify({
      id: 'backup-1',
      createdAt: '2026-04-18T10:00:00.000Z',
      schemaVersion: 1,
      deviceId: 'device-1',
      workspaceId: 'workspace-1',
      settings: [{
        id: 'app-settings',
        businessName: 'Selam Coffee',
        ownerName: 'Yohannes',
        language: 'en',
        currency: 'ETB',
        calendarType: 'auto',
        theme: 'light',
        inventoryCategories: [],
        createdAt: '2026-04-18T10:00:00.000Z',
        updatedAt: '2026-04-18T10:00:00.000Z',
        deletedAt: null,
      }],
      wallets: [],
      transactions: [],
      diftarPeople: [],
      debts: [],
      goals: [],
      invoices: [],
      inventory: [],
      budgets: [],
      zReports: [],
    }));

    expect(snapshot.settings).toHaveLength(1);
    expect(snapshot.workspaceId).toBe('workspace-1');
  });

  it('parses the legacy exported json backup shape', () => {
    const snapshot = parseIndexedDbBackup(JSON.stringify({
      exportDate: '2026-04-18T10:00:00.000Z',
      settings: {
        businessName: 'Selam Coffee',
        ownerName: 'Yohannes',
        language: 'am',
        currency: 'ETB',
        calendarType: 'ethiopian',
        theme: 'dark',
        inventoryCategories: [],
      },
      wallets: [],
      transactions: [],
      diftarPeople: [],
      debts: [],
    }));

    expect(snapshot.settings[0]?.id).toBe('app-settings');
    expect(snapshot.settings[0]?.language).toBe('am');
    expect(snapshot.createdAt).toBe('2026-04-18T10:00:00.000Z');
  });

  it('exports a single business snapshot without mixing other businesses', async () => {
    await mockDb.settings.put({
      id: 'app-settings',
      businessName: 'Business A',
      ownerName: 'Owner A',
      language: 'en',
      currency: 'ETB',
      calendarType: 'auto',
      theme: 'light',
      currentBusinessId: 'business-a',
      businesses: [
        { id: 'business-a', name: 'Business A', ownerName: 'Owner A', phoneNumber: '', address: '', businessType: 'Retail', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-18T10:00:00.000Z', updatedAt: '2026-04-18T10:00:00.000Z' },
        { id: 'business-b', name: 'Business B', ownerName: 'Owner B', phoneNumber: '', address: '', businessType: 'Retail', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-18T10:00:00.000Z', updatedAt: '2026-04-18T10:00:00.000Z' },
      ],
      inventoryCategories: [],
      createdAt: '2026-04-18T10:00:00.000Z',
      updatedAt: '2026-04-18T10:00:00.000Z',
      deletedAt: null,
    });
    await mockDb.wallets.bulkPut([
      { id: 'wallet-a', businessId: 'business-a', deletedAt: null },
      { id: 'wallet-b', businessId: 'business-b', deletedAt: null },
    ]);

    const snapshot = await exportIndexedDbSnapshot({ businessId: 'business-a' });

    expect(snapshot.backupScope).toBe('single-business');
    expect(snapshot.businessIds).toEqual(['business-a']);
    expect(snapshot.wallets).toHaveLength(1);
    expect(snapshot.wallets[0]?.businessId).toBe('business-a');
    expect(snapshot.settings[0]?.businesses).toHaveLength(1);
  });

  it('merges a restored business snapshot without overwriting other businesses', async () => {
    await mockDb.settings.put({
      id: 'app-settings',
      businessName: 'Business A',
      ownerName: 'Owner A',
      language: 'en',
      currency: 'ETB',
      calendarType: 'auto',
      theme: 'light',
      currentBusinessId: 'business-a',
      businesses: [
        { id: 'business-a', name: 'Business A', ownerName: 'Owner A', phoneNumber: '', address: '', businessType: 'Retail', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-18T10:00:00.000Z', updatedAt: '2026-04-18T10:00:00.000Z' },
      ],
      inventoryCategories: [],
      createdAt: '2026-04-18T10:00:00.000Z',
      updatedAt: '2026-04-18T10:00:00.000Z',
      deletedAt: null,
    });
    await mockDb.wallets.put({ id: 'wallet-a', businessId: 'business-a', deletedAt: null });

    await restoreIndexedDbSnapshot(parseIndexedDbBackup(JSON.stringify({
      id: 'backup-business-b',
      createdAt: '2026-04-19T10:00:00.000Z',
      schemaVersion: 1,
      deviceId: 'device-1',
      workspaceId: 'workspace-1',
      backupScope: 'single-business',
      businessIds: ['business-b'],
      settings: [{
        id: 'app-settings',
        businessName: 'Business B',
        ownerName: 'Owner B',
        language: 'en',
        currency: 'ETB',
        calendarType: 'auto',
        theme: 'light',
        currentBusinessId: 'business-b',
        businesses: [
          { id: 'business-b', name: 'Business B', ownerName: 'Owner B', phoneNumber: '', address: '', businessType: 'Retail', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-19T10:00:00.000Z', updatedAt: '2026-04-19T10:00:00.000Z' },
        ],
        inventoryCategories: [],
        createdAt: '2026-04-19T10:00:00.000Z',
        updatedAt: '2026-04-19T10:00:00.000Z',
        deletedAt: null,
      }],
      wallets: [{ id: 'wallet-b', businessId: 'business-b', deletedAt: null }],
      transactions: [],
      diftarPeople: [],
      debts: [],
      goals: [],
      invoices: [],
      inventory: [],
      budgets: [],
      zReports: [],
    })), { merge: true, businessId: 'business-b' });

    const settings = await mockDb.settings.get('app-settings');
    const wallets = await mockDb.wallets.toArray();

    expect(settings?.businesses).toHaveLength(2);
    expect(wallets.map((wallet) => wallet.businessId).sort()).toEqual(['business-a', 'business-b']);
  });
});
