/**
 * Transaction Service — Pure business logic for transaction operations.
 * UI → Context → Service → Storage
 */

import type { Transaction } from '@/context/AppContext';
import type { AccessPolicy } from '@/lib/accessControl';
import { combineAccess, requireLimit, requirePermission } from '@/lib/accessControl';

/**
 * Filter transactions for the current month.
 */
export function filterCurrentMonthTransactions(transactions: Transaction[]): Transaction[] {
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();
  return transactions.filter(t => {
    const d = new Date(t.date);
    return d.getMonth() === month && d.getFullYear() === year;
  });
}

/**
 * Calculate total income from a list of transactions.
 */
export function calcTotalIncome(transactions: Transaction[]): number {
  return transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Calculate total expense from a list of transactions.
 */
export function calcTotalExpense(transactions: Transaction[]): number {
  return transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Calculate net profit (income - expense).
 */
export function calcNetProfit(income: number, expense: number): number {
  return income - expense;
}

/**
 * Enforce transaction creation permissions and plan limits.
 */
export function canUserCreateTransaction(policy: AccessPolicy, currentTransactionCount: number) {
  return combineAccess(
    requirePermission(policy, 'transactions.add', 'transactionCreateDenied'),
    requireLimit(policy, 'transactions', currentTransactionCount, 'transactionLimitReached'),
  );
}
