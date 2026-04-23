import { describe, expect, it } from 'vitest';
import { canUserCreateTransaction } from '@/services/transactionService';
import { canUserCreateInvoice } from '@/services/invoiceService';
import { canUserCreateInventoryItem } from '@/services/inventoryService';
import { canUserCreateStaffMember } from '@/services/staffService';
import type { AccessPolicy } from '@/lib/accessControl';

function createPolicy(overrides?: Partial<AccessPolicy>): AccessPolicy {
  return {
    role: 'owner',
    hasPermission: () => true,
    canUseFeature: () => true,
    isWithinLimit: () => true,
    ...overrides,
  };
}

describe('access control', () => {
  it('allows staff to create transactions when permission exists', () => {
    const result = canUserCreateTransaction(createPolicy({ role: 'staff' }), 10);
    expect(result.allowed).toBe(true);
  });

  it('blocks transactions when the free plan limit is reached', () => {
    const result = canUserCreateTransaction(createPolicy({
      isWithinLimit: (resource) => resource !== 'transactions',
    }), 100);
    expect(result).toEqual({ allowed: false, reasonKey: 'transactionLimitReached' });
  });

  it('blocks invoice creation when invoices are not included in the plan', () => {
    const result = canUserCreateInvoice(createPolicy({
      canUseFeature: (feature) => feature !== 'invoices',
    }));
    expect(result).toEqual({ allowed: false, reasonKey: 'invoiceFeatureLocked' });
  });

  it('blocks inventory creation for staff without manage permission', () => {
    const result = canUserCreateInventoryItem(createPolicy({
      role: 'staff',
      hasPermission: (permission) => permission !== 'inventory.manage',
    }));
    expect(result).toEqual({ allowed: false, reasonKey: 'inventoryCreateDenied' });
  });

  it('blocks staff creation when the team limit is reached', () => {
    const result = canUserCreateStaffMember(createPolicy({
      isWithinLimit: (resource) => resource !== 'teamMembers',
    }), 5);
    expect(result).toEqual({ allowed: false, reasonKey: 'staffLimitReached' });
  });
});
