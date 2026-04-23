/**
 * Validators — Data integrity checks for all entity operations.
 * Returns { valid: boolean; error?: string } for each validation.
 */

import type { Transaction, Wallet, Debt, DiftarPerson, Invoice, InventoryItem, BudgetEntry } from '@/context/AppContext';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

// ---------- Transaction ----------

export function validateTransaction(
  tx: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
  wallets: Wallet[]
): ValidationResult {
  if (!tx.amount || tx.amount <= 0) return { valid: false, error: 'Amount must be positive' };
  if (!tx.categoryId) return { valid: false, error: 'Category is required' };
  if (!tx.walletId) return { valid: false, error: 'Wallet is required' };
  if (!tx.date) return { valid: false, error: 'Date is required' };

  const wallet = wallets.find(w => w.id === tx.walletId);
  if (!wallet) return { valid: false, error: 'Wallet not found' };

  if (tx.type === 'transfer') {
    if (!tx.toWalletId) return { valid: false, error: 'Destination wallet is required' };
    if (tx.walletId === tx.toWalletId) return { valid: false, error: 'Cannot transfer to same wallet' };
  }

  return { valid: true };
}

// ---------- Wallet ----------

export function validateWallet(wallet: Omit<Wallet, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): ValidationResult {
  if (!wallet.name?.trim()) return { valid: false, error: 'Wallet name is required' };
  if (wallet.balance < 0) return { valid: false, error: 'Initial balance cannot be negative' };
  return { valid: true };
}

export function canDeleteWallet(walletId: string, wallets: Wallet[], transactions: Transaction[]): ValidationResult {
  const wallet = wallets.find(w => w.id === walletId);
  if (!wallet) return { valid: false, error: 'Wallet not found' };
  if (wallet.balance !== 0) return { valid: false, error: 'Cannot delete wallet with balance' };
  return { valid: true };
}

// ---------- Person ----------

export function validatePerson(person: Omit<DiftarPerson, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): ValidationResult {
  if (!person.name?.trim()) return { valid: false, error: 'Name is required' };
  if (!person.type) return { valid: false, error: 'Type is required' };
  return { valid: true };
}

export function canDeletePerson(personId: string, debts: Debt[]): ValidationResult {
  const hasActiveDebts = debts.some(d => d.personId === personId && d.paidAmount < d.amount);
  if (hasActiveDebts) return { valid: false, error: 'Cannot delete person with active debts' };
  return { valid: true };
}

// ---------- Debt ----------

export function validateDebt(debt: Omit<Debt, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'payments' | 'status'>): ValidationResult {
  if (!debt.personId) return { valid: false, error: 'Person is required' };
  if (!debt.amount || debt.amount <= 0) return { valid: false, error: 'Amount must be positive' };
  if (!debt.description?.trim()) return { valid: false, error: 'Description is required' };
  if (debt.paidAmount < 0) return { valid: false, error: 'Paid amount cannot be negative' };
  if (debt.paidAmount > debt.amount) return { valid: false, error: 'Paid amount cannot exceed total' };
  return { valid: true };
}

export function validatePayment(
  debtId: string,
  amount: number,
  debts: Debt[]
): ValidationResult {
  if (amount <= 0) return { valid: false, error: 'Payment must be positive' };
  const debt = debts.find(d => d.id === debtId);
  if (!debt) return { valid: false, error: 'Debt not found' };
  const remaining = debt.amount - debt.paidAmount;
  if (amount > remaining) return { valid: false, error: `Payment exceeds remaining (${remaining})` };
  return { valid: true };
}

// ---------- Invoice ----------

export function validateInvoice(inv: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): ValidationResult {
  if (!inv.personId) return { valid: false, error: 'Person is required' };
  if (!inv.items?.length) return { valid: false, error: 'At least one item is required' };
  if (inv.totalAmount <= 0) return { valid: false, error: 'Total must be positive' };
  for (const item of inv.items) {
    if (!item.description?.trim()) return { valid: false, error: 'Item description is required' };
    if (item.quantity <= 0) return { valid: false, error: 'Quantity must be positive' };
    if (item.unitPrice <= 0) return { valid: false, error: 'Unit price must be positive' };
  }
  return { valid: true };
}

// ---------- Inventory ----------

export function validateInventoryItem(item: Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'movements'>): ValidationResult {
  if (!item.name?.trim()) return { valid: false, error: 'Product name is required' };
  if (item.quantity < 0) return { valid: false, error: 'Quantity cannot be negative' };
  if (item.unitPrice < 0) return { valid: false, error: 'Purchase price cannot be negative' };
  if (item.lowStockThreshold < 0) return { valid: false, error: 'Low stock threshold cannot be negative' };
  return { valid: true };
}

export function validateStockMovement(
  itemId: string,
  type: 'in' | 'out',
  quantity: number,
  inventory: InventoryItem[]
): ValidationResult {
  if (quantity <= 0) return { valid: false, error: 'Quantity must be positive' };
  if (type === 'out') {
    const item = inventory.find(i => i.id === itemId);
    if (!item) return { valid: false, error: 'Item not found' };
    if (quantity > item.quantity) return { valid: false, error: `Cannot remove more than available (${item.quantity})` };
  }
  return { valid: true };
}

// ---------- Budget ----------

export function validateBudget(budget: Omit<BudgetEntry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>): ValidationResult {
  if (!budget.name?.trim()) return { valid: false, error: 'Budget name is required' };
  if (budget.amount <= 0) return { valid: false, error: 'Budget amount must be positive' };
  if (!budget.startDate) return { valid: false, error: 'Start date is required' };
  if (!budget.endDate) return { valid: false, error: 'End date is required' };
  if (budget.startDate > budget.endDate) return { valid: false, error: 'Start date must be before end date' };
  
  // Validate category allocations don't exceed total
  const allocatedTotal = (budget.categoryAllocations || []).reduce((s, a) => s + a.amount, 0);
  if (allocatedTotal > budget.amount) {
    return { valid: false, error: 'Category allocations exceed total budget' };
  }
  
  return { valid: true };
}
