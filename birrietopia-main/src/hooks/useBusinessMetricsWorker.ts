import { useEffect, useMemo, useState } from 'react';
import type { Debt, DiftarPerson, InventoryItem, Transaction, Wallet } from '@/context/AppContext';

interface BusinessMetrics {
  totalCashOnHand: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  totalReceivable: number;
  totalPayable: number;
  overdueDebtCount: number;
  lowStockCount: number;
}

const initialMetrics: BusinessMetrics = {
  totalCashOnHand: 0,
  totalIncome: 0,
  totalExpense: 0,
  netProfit: 0,
  totalReceivable: 0,
  totalPayable: 0,
  overdueDebtCount: 0,
  lowStockCount: 0,
};

export function useBusinessMetricsWorker(input: {
  transactions: Transaction[];
  wallets: Wallet[];
  debts: Debt[];
  diftarPeople: DiftarPerson[];
  inventory: InventoryItem[];
}) {
  const [metrics, setMetrics] = useState<BusinessMetrics>(initialMetrics);

  const payload = useMemo(() => input, [input]);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/businessMetrics.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<BusinessMetrics>) => setMetrics(event.data);
    worker.postMessage(payload);

    return () => worker.terminate();
  }, [payload]);

  return metrics;
}
