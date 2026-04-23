/**
 * Invoice Service — Pure business logic for invoice operations.
 * UI → Context → Service → Storage
 */

import type { Invoice } from '@/context/AppContext';
import type { AccessPolicy } from '@/lib/accessControl';
import { combineAccess, requireFeature, requirePermission } from '@/lib/accessControl';

/**
 * Calculate total outstanding (unpaid) invoice amount.
 */
export function calcOutstandingTotal(invoices: Invoice[]): number {
  return invoices
    .filter(inv => inv.status !== 'paid')
    .reduce((sum, inv) => sum + inv.totalAmount, 0);
}

/**
 * Calculate total collected (paid) invoice amount.
 */
export function calcCollectedTotal(invoices: Invoice[]): number {
  return invoices
    .filter(inv => inv.status === 'paid')
    .reduce((sum, inv) => sum + inv.totalAmount, 0);
}

/**
 * Get invoices by status.
 */
export function filterInvoicesByStatus(invoices: Invoice[], status: Invoice['status']): Invoice[] {
  return invoices.filter(inv => inv.status === status);
}

/**
 * Enforce invoice creation permissions and Pro plan access.
 */
export function canUserCreateInvoice(policy: AccessPolicy) {
  return combineAccess(
    requireFeature(policy, 'invoices', 'invoiceFeatureLocked'),
    requirePermission(policy, 'invoices.manage', 'invoiceCreateDenied'),
  );
}
