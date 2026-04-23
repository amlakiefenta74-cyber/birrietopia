/**
 * Debt Service — Pure business logic for debt operations.
 * UI → Context → Service → Storage
 */

import type { Debt } from '@/context/AppContext';

/**
 * Calculate overdue days for a debt.
 */
export function calcOverdueDays(debt: Debt): number {
  if (!debt.dueDate || debt.paidAmount >= debt.amount) return 0;
  const due = new Date(debt.dueDate);
  const now = new Date();
  const diff = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

/**
 * Calculate remaining balance on a debt.
 */
export function calcDebtRemaining(debt: Debt): number {
  return Math.max(0, debt.amount - debt.paidAmount);
}

/**
 * Get debt status label.
 */
export function getDebtStatus(debt: Debt): 'paid' | 'partial' | 'unpaid' | 'overdue' {
  if (debt.paidAmount >= debt.amount) return 'paid';
  if (calcOverdueDays(debt) > 0) return 'overdue';
  if (debt.paidAmount > 0) return 'partial';
  return 'unpaid';
}
