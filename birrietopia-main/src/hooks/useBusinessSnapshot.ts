import { useCallback, useMemo } from 'react';
import { db } from '@/lib/db';
import { filterBusinessItems } from '@/lib/businessScope';
import { useDexieLiveQuery } from '@/hooks/useDexieLiveQuery';
import type { BudgetEntry, Debt, DiftarPerson, InventoryItem, Transaction, Wallet } from '@/context/AppContext';

export function useBusinessSnapshot() {
  const loadSettings = useCallback(() => db.settings.get('app-settings'), []);
  const loadWallets = useCallback(() => db.wallets.toArray(), []);
  const loadTransactions = useCallback(() => db.transactions.toArray(), []);
  const loadPeople = useCallback(() => db.diftarPeople.toArray(), []);
  const loadDebts = useCallback(() => db.debts.toArray(), []);
  const loadInventory = useCallback(() => db.inventory.toArray(), []);
  const loadBudgets = useCallback(() => db.budgets.toArray(), []);

  const settings = useDexieLiveQuery(loadSettings, null);
  const wallets = useDexieLiveQuery<Wallet[]>(loadWallets, []);
  const transactions = useDexieLiveQuery<Transaction[]>(loadTransactions, []);
  const diftarPeople = useDexieLiveQuery<DiftarPerson[]>(loadPeople, []);
  const debts = useDexieLiveQuery<Debt[]>(loadDebts, []);
  const inventory = useDexieLiveQuery<InventoryItem[]>(loadInventory, []);
  const budgets = useDexieLiveQuery<BudgetEntry[]>(loadBudgets, []);
  const currentBusinessId = settings?.currentBusinessId ?? 'business_default';

  return useMemo(() => ({
    wallets: filterBusinessItems(wallets, currentBusinessId),
    transactions: filterBusinessItems(transactions, currentBusinessId),
    diftarPeople: filterBusinessItems(diftarPeople, currentBusinessId),
    debts: filterBusinessItems(debts, currentBusinessId),
    inventory: filterBusinessItems(inventory, currentBusinessId),
    budgets: filterBusinessItems(budgets, currentBusinessId),
  }), [budgets, currentBusinessId, debts, diftarPeople, inventory, transactions, wallets]);
}
