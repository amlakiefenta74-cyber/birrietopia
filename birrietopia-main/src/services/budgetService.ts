/**
 * Budget Service — Pure business logic for budget operations.
 * UI → Context → Service → Storage
 */

import type { BudgetEntry, Transaction } from '@/context/AppContext';
import { defaultCategories } from '@/context/AppContext';

/**
 * Get the currently active budget based on today's date.
 */
export function findActiveBudget(budgets: BudgetEntry[]): BudgetEntry | undefined {
  const today = new Date().toISOString().split('T')[0];
  return budgets.find(b => b.startDate <= today && b.endDate >= today) || budgets[0];
}

/**
 * Calculate spending for a category within a date range.
 */
export function calcCategorySpending(
  transactions: Transaction[],
  categoryId: string,
  startDate: string,
  endDate: string
): number {
  return transactions
    .filter(tx => tx.type === 'expense' && tx.date >= startDate && tx.date <= endDate)
    .filter(tx => {
      const cat = defaultCategories.find(c => c.id === categoryId);
      if (!cat) return false;
      if (tx.categoryId === categoryId) return true;
      return cat.subcategories.some(sc => sc.id === tx.categoryId);
    })
    .reduce((sum, tx) => sum + tx.amount, 0);
}

/**
 * Calculate budget utilization percentage.
 */
export function calcBudgetUtilization(budget: BudgetEntry, totalSpent: number): number {
  return budget.amount > 0 ? Math.round((totalSpent / budget.amount) * 100) : 0;
}
