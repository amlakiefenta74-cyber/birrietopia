/**
 * Wallet Service — Pure business logic for wallet operations.
 * UI → Context → Service → Storage
 */

import type { Wallet, Transaction } from '@/context/AppContext';
import { assertTransactionWalletCoverage, assertValidFinancialAmount, assertWalletIntegrity } from '@/services/financialSafety';

export interface WalletBalanceUpdate {
  type: string;
  amount: number;
  walletId: string;
  toWalletId?: string;
}

/**
 * Apply a transaction's effect on wallet balances.
 * direction: 1 = apply, -1 = reverse
 */
export function applyTxToWallets(
  wallets: Wallet[],
  tx: WalletBalanceUpdate,
  direction: 1 | -1
): Wallet[] {
  assertValidFinancialAmount(tx.amount);
  assertTransactionWalletCoverage(wallets, {
    type: tx.type as Transaction['type'],
    walletId: tx.walletId,
    toWalletId: tx.toWalletId,
  });

  const nextWallets = wallets.map(w => {
    if (tx.type === 'income' && w.id === tx.walletId) {
      return { ...w, balance: w.balance + tx.amount * direction };
    }
    if (tx.type === 'expense' && w.id === tx.walletId) {
      return { ...w, balance: w.balance - tx.amount * direction };
    }
    if (tx.type === 'transfer') {
      if (w.id === tx.walletId) return { ...w, balance: w.balance - tx.amount * direction };
      if (w.id === tx.toWalletId) return { ...w, balance: w.balance + tx.amount * direction };
    }
    return w;
  });

  assertWalletIntegrity(nextWallets);
  return nextWallets;
}

/**
 * Calculate total cash on hand (positive balances only).
 */
export function calcTotalCashOnHand(wallets: Wallet[]): number {
  return wallets.reduce((sum, w) => sum + Math.max(0, w.balance), 0);
}
