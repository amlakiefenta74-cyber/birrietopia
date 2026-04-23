import { describe, expect, it } from 'vitest';
import type { Debt, Invoice, Transaction, Wallet } from '@/context/AppContext';
import { applyDebtRepaymentMutation, applyInvoicePaymentMutation, applyTransactionMutation } from '@/services/financialMutations';

function buildWallet(id: string, balance: number): Wallet {
  return {
    id,
    name: id,
    nameAm: id,
    balance,
    icon: 'banknote',
    color: '#16A34A',
    createdAt: '2026-04-15T00:00:00.000Z',
    updatedAt: '2026-04-15T00:00:00.000Z',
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
    linkedDebtId: partial.linkedDebtId,
    date: partial.date ?? '2026-04-15',
    note: partial.note ?? '',
    createdAt: '2026-04-15T00:00:00.000Z',
    updatedAt: '2026-04-15T00:00:00.000Z',
    deletedAt: null,
  };
}

describe('financial mutations', () => {
  it('adds income and updates the wallet balance correctly', () => {
    const wallets = [buildWallet('cash', 100)];
    const transaction = buildTransaction({ id: 'tx-income', type: 'income', amount: 50, walletId: 'cash', categoryId: 'sc1' });

    const mutation = applyTransactionMutation(wallets, transaction);

    expect(mutation.wallets[0].balance).toBe(150);
    expect(mutation.transactions[0].id).toBe('tx-income');
  });

  it('adds expense and reduces the wallet balance correctly', () => {
    const wallets = [buildWallet('cash', 100)];
    const transaction = buildTransaction({ id: 'tx-expense', type: 'expense', amount: 40, walletId: 'cash', categoryId: 'sc4' });

    const mutation = applyTransactionMutation(wallets, transaction);

    expect(mutation.wallets[0].balance).toBe(60);
  });

  it('records debt repayment and updates debt plus wallet together', () => {
    const wallets = [buildWallet('cash', 100)];
    const debt: Debt = {
      id: 'debt-1',
      personId: 'customer-1',
      description: 'Open tab',
      amount: 200,
      paidAmount: 50,
      dueDate: '2026-04-20',
      payments: [],
      status: 'partial',
      createdAt: '2026-04-10T00:00:00.000Z',
      updatedAt: '2026-04-10T00:00:00.000Z',
      deletedAt: null,
    };
    const linkedTransaction = buildTransaction({ id: 'tx-debt', type: 'income', amount: 75, walletId: 'cash', categoryId: 'sc11', linkedDebtId: 'debt-1' });

    const mutation = applyDebtRepaymentMutation({
      debts: [debt],
      wallets,
      debtId: 'debt-1',
      payment: {
        id: 'payment-1',
        amount: 75,
        date: '2026-04-15',
        note: 'Collected',
        walletId: 'cash',
        linkedTransactionId: 'tx-debt',
      },
      linkedTransaction,
      updatedAt: '2026-04-15T00:00:00.000Z',
    });

    expect(mutation.debt.paidAmount).toBe(125);
    expect(mutation.debt.payments).toHaveLength(1);
    expect(mutation.wallets[0].balance).toBe(175);
    expect(mutation.transactions[0].id).toBe('tx-debt');
  });

  it('moves balances correctly for wallet transfers', () => {
    const wallets = [buildWallet('cash', 100), buildWallet('telebirr', 25)];
    const transaction = buildTransaction({
      id: 'tx-transfer',
      type: 'transfer',
      amount: 40,
      walletId: 'cash',
      toWalletId: 'telebirr',
      categoryId: 'transfer',
    });

    const mutation = applyTransactionMutation(wallets, transaction);

    expect(mutation.wallets.find((wallet) => wallet.id === 'cash')?.balance).toBe(60);
    expect(mutation.wallets.find((wallet) => wallet.id === 'telebirr')?.balance).toBe(65);
  });

  it('marks invoice paid and creates the matching income transaction', () => {
    const wallets = [buildWallet('cash', 100)];
    const invoice: Invoice = {
      id: 'invoice-1',
      personId: 'customer-1',
      items: [{ description: 'Coffee beans', quantity: 1, unitPrice: 300 }],
      totalAmount: 300,
      status: 'sent',
      note: '',
      createdAt: '2026-04-12T00:00:00.000Z',
      updatedAt: '2026-04-12T00:00:00.000Z',
      deletedAt: null,
    };
    const paymentTransaction = buildTransaction({ id: 'tx-invoice', type: 'income', amount: 300, walletId: 'cash', categoryId: 'sc1', note: 'Invoice payment' });

    const mutation = applyInvoicePaymentMutation({
      invoices: [invoice],
      wallets,
      invoiceId: 'invoice-1',
      paymentTransaction,
      updatedAt: '2026-04-15T00:00:00.000Z',
    });

    expect(mutation.invoice.status).toBe('paid');
    expect(mutation.wallets[0].balance).toBe(400);
    expect(mutation.transactions[0].note).toBe('Invoice payment');
  });
});
