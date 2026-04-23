import type { Transaction, Wallet } from '@/context/AppContext';

function isFiniteAmount(value: number): boolean {
  return Number.isFinite(value) && !Number.isNaN(value);
}

export function assertWalletIntegrity(wallets: Wallet[]): void {
  const seenIds = new Set<string>();

  for (const wallet of wallets) {
    if (seenIds.has(wallet.id)) {
      throw new Error(`Duplicate wallet detected: ${wallet.id}`);
    }
    seenIds.add(wallet.id);

    if (!isFiniteAmount(wallet.balance)) {
      throw new Error(`Wallet ${wallet.id} has an invalid balance`);
    }

    if (wallet.balance < 0) {
      throw new Error(`Wallet ${wallet.id} cannot go negative`);
    }
  }
}

export function assertTransactionWalletCoverage(wallets: Wallet[], transaction: Pick<Transaction, 'type' | 'walletId' | 'toWalletId'>): void {
  const walletIds = new Set(wallets.map((wallet) => wallet.id));
  if (!walletIds.has(transaction.walletId)) {
    throw new Error(`Source wallet not found: ${transaction.walletId}`);
  }

  if (transaction.type === 'transfer') {
    if (!transaction.toWalletId) {
      throw new Error('Transfer destination wallet is required');
    }
    if (!walletIds.has(transaction.toWalletId)) {
      throw new Error(`Destination wallet not found: ${transaction.toWalletId}`);
    }
  }
}

export function assertValidFinancialAmount(amount: number): void {
  if (!isFiniteAmount(amount) || amount <= 0) {
    throw new Error('Financial amount must be a positive finite number');
  }
}
