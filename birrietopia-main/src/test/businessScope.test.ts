import { describe, expect, it } from 'vitest';
import { buildBusinessScopedSettingsRecord, filterBusinessItems, mergeBusinessScopedSettings } from '@/lib/businessScope';
import type { AppSettingsRecord } from '@/lib/db';

const baseSettings: AppSettingsRecord = {
  id: 'app-settings',
  businessName: 'Business A',
  ownerName: 'Owner A',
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
  currentBusinessId: 'business-a',
  businesses: [
    { id: 'business-a', name: 'Business A', ownerName: 'Owner A', phoneNumber: '', address: '', businessType: 'Retail', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-23T00:00:00.000Z', updatedAt: '2026-04-23T00:00:00.000Z' },
    { id: 'business-b', name: 'Business B', ownerName: 'Owner B', phoneNumber: '', address: '', businessType: 'Wholesale', currency: 'USD', inventoryCategories: [], createdAt: '2026-04-23T00:00:00.000Z', updatedAt: '2026-04-23T00:00:00.000Z' },
  ],
  inventoryCategories: [],
  createdAt: '2026-04-23T00:00:00.000Z',
  updatedAt: '2026-04-23T00:00:00.000Z',
  deletedAt: null,
};

describe('businessScope', () => {
  it('filters records by active business without leaking deleted rows', () => {
    const rows = [
      { id: '1', businessId: 'business-a', deletedAt: null },
      { id: '2', businessId: 'business-b', deletedAt: null },
      { id: '3', businessId: 'business-a', deletedAt: '2026-04-23T01:00:00.000Z' },
    ];

    expect(filterBusinessItems(rows, 'business-a')).toEqual([{ id: '1', businessId: 'business-a', deletedAt: null }]);
    expect(filterBusinessItems(rows, 'business-b')).toEqual([{ id: '2', businessId: 'business-b', deletedAt: null }]);
  });

  it('builds a single-business settings view for scoped backup and sync', () => {
    const scoped = buildBusinessScopedSettingsRecord(baseSettings, 'business-b');

    expect(scoped.currentBusinessId).toBe('business-b');
    expect(scoped.businesses).toHaveLength(1);
    expect(scoped.businesses?.[0]?.name).toBe('Business B');
    expect(scoped.currency).toBe('USD');
  });

  it('merges restored business settings without overwriting existing businesses', () => {
    const incoming: AppSettingsRecord = {
      ...baseSettings,
      businessName: 'Business C',
      ownerName: 'Owner C',
      currentBusinessId: 'business-c',
      businesses: [
        { id: 'business-c', name: 'Business C', ownerName: 'Owner C', phoneNumber: '', address: '', businessType: 'Service', currency: 'ETB', inventoryCategories: [], createdAt: '2026-04-24T00:00:00.000Z', updatedAt: '2026-04-24T00:00:00.000Z' },
      ],
    };

    const merged = mergeBusinessScopedSettings(baseSettings, incoming, ['business-c']);

    expect(merged.businesses).toHaveLength(3);
    expect(merged.businesses?.map((business) => business.id).sort()).toEqual(['business-a', 'business-b', 'business-c']);
    expect(merged.currentBusinessId).toBe('business-c');
  });
});
