/**
 * Calculations — Business logic for reporting, analytics, and derived data.
 * Pure functions with no side effects — fully testable.
 */

import type {
  Transaction, Wallet, Debt, DiftarPerson, Invoice,
  InventoryItem, BudgetEntry, BudgetCategoryAllocation,
} from '@/context/AppContext';
import { defaultCategories } from '@/context/AppContext';

// ---------- Date helpers ----------

export function getDateRange(period: 'today' | 'week' | 'month' | 'year' | 'custom', start?: string, end?: string) {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  switch (period) {
    case 'today':
      return { start: todayStr, end: todayStr };
    case 'week': {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      return { start: weekStart.toISOString().split('T')[0], end: todayStr };
    }
    case 'month': {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: monthStart.toISOString().split('T')[0], end: todayStr };
    }
    case 'year': {
      const yearStart = new Date(now.getFullYear(), 0, 1);
      return { start: yearStart.toISOString().split('T')[0], end: todayStr };
    }
    case 'custom':
      return { start: start || todayStr, end: end || todayStr };
  }
}

export function filterTransactionsByDateRange(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): Transaction[] {
  return transactions.filter(t => t.date >= startDate && t.date <= endDate);
}

// ---------- Income / Expense summaries ----------

export function calcTotalIncome(transactions: Transaction[]): number {
  return transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
}

export function calcTotalExpense(transactions: Transaction[]): number {
  return transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
}

export function calcNetProfit(transactions: Transaction[]): number {
  return calcTotalIncome(transactions) - calcTotalExpense(transactions);
}

export function calcCashOnHand(wallets: Wallet[]): number {
  return wallets.reduce((s, w) => s + Math.max(0, w.balance), 0);
}

// ---------- Category breakdown ----------

export interface CategoryBreakdown {
  categoryId: string;
  categoryName: string;
  icon: string;
  total: number;
  percentage: number;
  transactionCount: number;
}

export function calcExpenseByCategory(
  transactions: Transaction[],
  language: 'en' | 'am' = 'en'
): CategoryBreakdown[] {
  const expenses = transactions.filter(t => t.type === 'expense');
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
  if (totalExpense === 0) return [];

  const map = new Map<string, { total: number; count: number }>();

  for (const tx of expenses) {
    // Resolve to parent category
    let parentCatId = tx.categoryId;
    for (const cat of defaultCategories) {
      if (cat.subcategories.some(sc => sc.id === tx.categoryId)) {
        parentCatId = cat.id;
        break;
      }
    }
    const entry = map.get(parentCatId) || { total: 0, count: 0 };
    entry.total += tx.amount;
    entry.count++;
    map.set(parentCatId, entry);
  }

  return Array.from(map.entries())
    .map(([catId, { total, count }]) => {
      const cat = defaultCategories.find(c => c.id === catId);
      return {
        categoryId: catId,
        categoryName: cat ? (language === 'am' ? cat.nameAm : cat.name) : catId,
        icon: cat?.icon || '📋',
        total,
        percentage: Math.round((total / totalExpense) * 100),
        transactionCount: count,
      };
    })
    .sort((a, b) => b.total - a.total);
}

// ---------- Daily aggregation for charts ----------

export interface DailyAggregate {
  date: string;
  income: number;
  expense: number;
  profit: number;
}

export function calcDailyAggregates(transactions: Transaction[]): DailyAggregate[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    const entry = map.get(tx.date) || { income: 0, expense: 0 };
    if (tx.type === 'income') entry.income += tx.amount;
    else entry.expense += tx.amount;
    map.set(tx.date, entry);
  }

  return Array.from(map.entries())
    .map(([date, { income, expense }]) => ({
      date,
      income,
      expense,
      profit: income - expense,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- Debt analytics ----------

export interface DebtSummary {
  totalReceivable: number;
  totalPayable: number;
  netPosition: number;
  overdueCount: number;
  overdueAmount: number;
}

export function calcDebtSummary(
  debts: Debt[],
  people: DiftarPerson[]
): DebtSummary {
  const now = new Date();
  let totalReceivable = 0;
  let totalPayable = 0;
  let overdueCount = 0;
  let overdueAmount = 0;

  for (const debt of debts) {
    const remaining = debt.amount - debt.paidAmount;
    if (remaining <= 0) continue;

    const person = people.find(p => p.id === debt.personId);
    if (person?.type === 'customer') {
      totalReceivable += remaining;
    } else {
      totalPayable += remaining;
    }

    if (debt.dueDate && new Date(debt.dueDate) < now) {
      overdueCount++;
      overdueAmount += remaining;
    }
  }

  return {
    totalReceivable,
    totalPayable,
    netPosition: totalReceivable - totalPayable,
    overdueCount,
    overdueAmount,
  };
}

// ---------- Budget analytics ----------

export interface BudgetAnalysis {
  budgetId: string;
  name: string;
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  percentage: number;
  isOverBudget: boolean;
  categoryBreakdown: Array<{
    categoryId: string;
    allocated: number;
    spent: number;
    remaining: number;
    percentage: number;
    isOver: boolean;
  }>;
}

export function analyzeBudget(
  budget: BudgetEntry,
  transactions: Transaction[]
): BudgetAnalysis {
  const periodTxns = filterTransactionsByDateRange(transactions, budget.startDate, budget.endDate);
  const totalSpent = calcTotalExpense(periodTxns);

  const categoryBreakdown = (budget.categoryAllocations || []).map(alloc => {
    const spent = periodTxns
      .filter(tx => tx.type === 'expense')
      .filter(tx => {
        const cat = defaultCategories.find(c => c.id === alloc.categoryId);
        if (!cat) return false;
        return tx.categoryId === alloc.categoryId || cat.subcategories.some(sc => sc.id === tx.categoryId);
      })
      .reduce((s, tx) => s + tx.amount, 0);

    return {
      categoryId: alloc.categoryId,
      allocated: alloc.amount,
      spent,
      remaining: alloc.amount - spent,
      percentage: alloc.amount > 0 ? Math.round((spent / alloc.amount) * 100) : 0,
      isOver: spent > alloc.amount,
    };
  });

  return {
    budgetId: budget.id,
    name: budget.name,
    totalBudget: budget.amount,
    totalSpent,
    remaining: budget.amount - totalSpent,
    percentage: budget.amount > 0 ? Math.round((totalSpent / budget.amount) * 100) : 0,
    isOverBudget: totalSpent > budget.amount,
    categoryBreakdown,
  };
}

// ---------- Inventory analytics ----------

export interface InventorySummary {
  totalProducts: number;
  totalValue: number;
  potentialRevenue: number;
  potentialProfit: number;
  lowStockItems: InventoryItem[];
  outOfStockItems: InventoryItem[];
  categoryBreakdown: Array<{
    category: string;
    count: number;
    value: number;
  }>;
}

export function calcInventorySummary(inventory: InventoryItem[]): InventorySummary {
  const totalValue = inventory.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const potentialRevenue = inventory.reduce((s, i) => s + i.quantity * (i.sellingPrice || i.unitPrice), 0);
  const lowStockItems = inventory.filter(i => i.quantity > 0 && i.quantity <= i.lowStockThreshold);
  const outOfStockItems = inventory.filter(i => i.quantity === 0);

  const catMap = new Map<string, { count: number; value: number }>();
  for (const item of inventory) {
    const cat = item.category || 'other';
    const entry = catMap.get(cat) || { count: 0, value: 0 };
    entry.count++;
    entry.value += item.quantity * item.unitPrice;
    catMap.set(cat, entry);
  }

  return {
    totalProducts: inventory.length,
    totalValue,
    potentialRevenue,
    potentialProfit: potentialRevenue - totalValue,
    lowStockItems,
    outOfStockItems,
    categoryBreakdown: Array.from(catMap.entries()).map(([category, data]) => ({
      category,
      ...data,
    })),
  };
}

// ---------- Cash flow report ----------

export interface CashFlowEntry {
  date: string;
  type: 'income' | 'expense' | 'debt_payment';
  category: string;
  description: string;
  amountIn: number;
  amountOut: number;
  source: 'transaction' | 'debt';
  sourceId: string;
}

export function buildCashFlowReport(
  transactions: Transaction[],
  debts: Debt[],
  people: DiftarPerson[],
  startDate: string,
  endDate: string,
  getCategoryName: (id: string) => string
): CashFlowEntry[] {
  const entries: CashFlowEntry[] = [];

  // From transactions
  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;
    if (tx.date < startDate || tx.date > endDate) continue;
    entries.push({
      date: tx.date,
      type: tx.type,
      category: getCategoryName(tx.categoryId),
      description: tx.note || getCategoryName(tx.categoryId),
      amountIn: tx.type === 'income' ? tx.amount : 0,
      amountOut: tx.type === 'expense' ? tx.amount : 0,
      source: 'transaction',
      sourceId: tx.id,
    });
  }

  // Sort by date descending
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- Wallet balance reconciliation ----------

export function reconcileWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[]
): Map<string, { expected: number; actual: number; difference: number }> {
  const result = new Map<string, { expected: number; actual: number; difference: number }>();

  for (const w of wallets) {
    // Calculate expected balance from initial + all transactions
    let expected = 0; // We don't track initial balance separately, so this is approximate
    for (const tx of transactions) {
      if (tx.type === 'income' && tx.walletId === w.id) expected += tx.amount;
      if (tx.type === 'expense' && tx.walletId === w.id) expected -= tx.amount;
      if (tx.type === 'transfer') {
        if (tx.walletId === w.id) expected -= tx.amount;
        if (tx.toWalletId === w.id) expected += tx.amount;
      }
    }
    result.set(w.id, {
      expected,
      actual: w.balance,
      difference: w.balance - expected,
    });
  }

  return result;
}
