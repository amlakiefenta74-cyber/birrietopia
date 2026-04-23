import type { Debt, DiftarPerson, InventoryItem, Transaction, Wallet } from '@/context/AppContext';

interface WorkerInput {
  transactions: Transaction[];
  wallets: Wallet[];
  debts: Debt[];
  diftarPeople: DiftarPerson[];
  inventory: InventoryItem[];
}

interface WorkerOutput {
  totalCashOnHand: number;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  totalReceivable: number;
  totalPayable: number;
  overdueDebtCount: number;
  lowStockCount: number;
}

self.onmessage = (event: MessageEvent<WorkerInput>) => {
  const { transactions, wallets, debts, diftarPeople, inventory } = event.data;
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const currentMonthTransactions = transactions.filter((transaction) => {
    const date = new Date(transaction.date);
    return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
  });

  const totalIncome = currentMonthTransactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalExpense = currentMonthTransactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const totalReceivable = debts
    .filter((debt) => diftarPeople.find((person) => person.id === debt.personId)?.type === 'customer')
    .reduce((sum, debt) => sum + (debt.amount - debt.paidAmount), 0);
  const totalPayable = debts
    .filter((debt) => diftarPeople.find((person) => person.id === debt.personId)?.type === 'supplier')
    .reduce((sum, debt) => sum + (debt.amount - debt.paidAmount), 0);

  const overdueDebtCount = debts.filter((debt) => debt.dueDate && new Date(debt.dueDate) < now && debt.paidAmount < debt.amount).length;
  const lowStockCount = inventory.filter((item) => item.quantity <= item.lowStockThreshold).length;
  const totalCashOnHand = wallets.reduce((sum, wallet) => sum + Math.max(0, wallet.balance), 0);

  const output: WorkerOutput = {
    totalCashOnHand,
    totalIncome,
    totalExpense,
    netProfit: totalIncome - totalExpense,
    totalReceivable,
    totalPayable,
    overdueDebtCount,
    lowStockCount,
  };

  postMessage(output);
};
