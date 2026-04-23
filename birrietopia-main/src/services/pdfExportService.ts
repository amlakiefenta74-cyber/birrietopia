import type { Transaction } from '@/context/AppContext';

async function buildPdf(title: string, lines: string[]) {
  const { default: jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  pdf.setFontSize(18);
  pdf.text(title, 40, y);
  y += 24;

  pdf.setFontSize(10);
  lines.forEach((line) => {
    if (y > 780) {
      pdf.addPage();
      y = 48;
    }
    pdf.text(line, 40, y);
    y += 16;
  });

  return pdf;
}

export async function exportTransactionListPDF(params: {
  title: string;
  transactions: Transaction[];
  formatCurrency: (amount: number) => string;
}): Promise<void> {
  const lines = params.transactions.map(
    (tx) =>
      `${tx.date} | ${tx.type.toUpperCase()} | ${params.formatCurrency(tx.amount)} | ${tx.note || '-'}`
  );
  const pdf = await buildPdf(params.title, lines);
  pdf.save(`${params.title.replace(/\s+/g, '_').toLowerCase()}.pdf`);
}

export async function exportDailyCashBookPDF(params: {
  title: string;
  date: string;
  transactions: Transaction[];
  totalIncome: number;
  totalExpense: number;
  formatCurrency: (amount: number) => string;
}): Promise<void> {
  const lines = [
    `Date: ${params.date}`,
    `Total income: ${params.formatCurrency(params.totalIncome)}`,
    `Total expense: ${params.formatCurrency(params.totalExpense)}`,
    `Net: ${params.formatCurrency(params.totalIncome - params.totalExpense)}`,
    '',
    ...params.transactions.map(
      (tx) => `${tx.date} | ${tx.type} | ${params.formatCurrency(tx.amount)} | ${tx.note || '-'}`
    ),
  ];

  const pdf = await buildPdf(params.title, lines);
  pdf.save(`cash_book_${params.date}.pdf`);
}

export async function exportMonthlyReportPDF(params: {
  title: string;
  monthLabel: string;
  totalIncome: number;
  totalExpense: number;
  totalTransactions: number;
  formatCurrency: (amount: number) => string;
}): Promise<void> {
  const lines = [
    `Period: ${params.monthLabel}`,
    `Transactions: ${params.totalTransactions}`,
    `Total income: ${params.formatCurrency(params.totalIncome)}`,
    `Total expense: ${params.formatCurrency(params.totalExpense)}`,
    `Net result: ${params.formatCurrency(params.totalIncome - params.totalExpense)}`,
  ];

  const pdf = await buildPdf(params.title, lines);
  pdf.save(`monthly_report_${params.monthLabel.replace(/\s+/g, '_')}.pdf`);
}
