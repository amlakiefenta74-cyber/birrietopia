import type { Debt, DebtPayment, Invoice, Transaction, Wallet } from '@/context/AppContext';
import { assertValidFinancialAmount, assertWalletIntegrity } from '@/services/financialSafety';
import { applyTxToWallets } from '@/services/walletService';

function computeDebtStatus(amount: number, paidAmount: number, dueDate?: string): Debt['status'] {
  if (paidAmount >= amount) return 'paid';
  if (paidAmount > 0) return 'partial';
  if (dueDate && new Date(dueDate) < new Date()) return 'overdue';
  return 'unpaid';
}

export function applyTransactionMutation(wallets: Wallet[], transaction: Transaction) {
  assertValidFinancialAmount(transaction.amount);
  return {
    wallets: applyTxToWallets(wallets, transaction, 1),
    transactions: [transaction],
  };
}

export function applyDebtRepaymentMutation(input: {
  debts: Debt[];
  wallets: Wallet[];
  debtId: string;
  payment: DebtPayment;
  linkedTransaction?: Transaction;
  updatedAt: string;
}) {
  const debt = input.debts.find((item) => item.id === input.debtId && item.deletedAt === null);
  if (!debt) {
    throw new Error('Debt not found');
  }

  const nextPaidAmount = debt.paidAmount + input.payment.amount;
  const nextDebt: Debt = {
    ...debt,
    paidAmount: nextPaidAmount,
    payments: [...debt.payments, input.payment],
    status: computeDebtStatus(debt.amount, nextPaidAmount, debt.dueDate),
    updatedAt: input.updatedAt,
  };

  assertValidFinancialAmount(input.payment.amount);

  const nextWallets = input.linkedTransaction ? applyTxToWallets(input.wallets, input.linkedTransaction, 1) : input.wallets;
  assertWalletIntegrity(nextWallets);

  return {
    debt: nextDebt,
    debts: input.debts.map((item) => (item.id === nextDebt.id ? nextDebt : item)),
    wallets: nextWallets,
    transactions: input.linkedTransaction ? [input.linkedTransaction] : [],
  };
}

export function applyInvoicePaymentMutation(input: {
  invoices: Invoice[];
  wallets: Wallet[];
  invoiceId: string;
  paymentTransaction: Transaction;
  updatedAt: string;
}) {
  const invoice = input.invoices.find((item) => item.id === input.invoiceId && item.deletedAt === null);
  if (!invoice) {
    throw new Error('Invoice not found');
  }

  if (invoice.status === 'paid') {
    throw new Error('Invoice already paid');
  }

  const nextInvoice: Invoice = {
    ...invoice,
    status: 'paid',
    updatedAt: input.updatedAt,
  };

  assertValidFinancialAmount(input.paymentTransaction.amount);
  const nextWallets = applyTxToWallets(input.wallets, input.paymentTransaction, 1);
  assertWalletIntegrity(nextWallets);

  return {
    invoice: nextInvoice,
    invoices: input.invoices.map((item) => (item.id === nextInvoice.id ? nextInvoice : item)),
    wallets: nextWallets,
    transactions: [input.paymentTransaction],
  };
}
