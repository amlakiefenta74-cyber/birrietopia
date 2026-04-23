import { describe, expect, it } from 'vitest';
import type { Transaction, Wallet } from '@/context/AppContext';
import { assertWalletIntegrity } from '@/services/financialSafety';
import { applyTxToWallets } from '@/services/walletService';

function buildWallet(id: string, balance: number): Wallet {
  return {
    id,
    name: id,
    nameAm: id,
    balance,
    icon: 'banknote',
    color: '#16A34A',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  };
}

function buildTransaction(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'walletId' | 'categoryId'>): Transaction {
  return {
    id: partial.id,
    type: partial.type,
    amount: partial.amount,
    categoryId: partial.categoryId,
    walletId: partial.walletId,
    toWalletId: partial.toWalletId,
    date: partial.date ?? '2026-04-18',
    note: partial.note ?? '',
    linkedDebtId: partial.linkedDebtId,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  };
}

describe('financial safety', () => {
  it('rejects wallet snapshots with negative balances', () => {
    expect(() => assertWalletIntegrity([buildWallet('cash', -1)])).toThrow(/cannot go negative/i);
  });

  it('prevents expense mutations that would overdraw a wallet', () => {
    const wallets = [buildWallet('cash', 20)];
    const transaction = buildTransaction({
      id: 'expense-1',
      type: 'expense',
      amount: 50,
      walletId: 'cash',
      categoryId: 'sc4',
    });

    expect(() => applyTxToWallets(wallets, transaction, 1)).toThrow(/cannot go negative/i);
  });
});
