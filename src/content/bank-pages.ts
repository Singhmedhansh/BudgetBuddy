/**
 * One page per bank whose statements FinTrack reads without the AI reader. Each claim here matches the import code:
 * CSV columns from src/domain/statement.ts and the PDF layouts in hdfc-statement.ts and indian-bank-statement.ts.
 */
export type BankPage = {
  slug: string;
  bank: string;
  short: string;
  title: string;
  description: string;
  /** Column names of the kind this bank uses that FinTrack's CSV import recognises by name. */
  csvColumns: string;
  pdf: string;
};

export const BANK_PAGES_UPDATED = "2026-12-26";

const make = (slug: string, bank: string, short: string, csvColumns: string, pdf: string): BankPage => ({
  slug,
  bank,
  short,
  title: `${short} Bank Statement to Expense Tracker: Import CSV or PDF Free`,
  description: `Import your ${bank} statement into FinTrack as CSV or PDF, including the locked PDF the bank emails. Review each row, then see where your money went.`,
  csvColumns,
  pdf,
});

export const BANK_PAGES: BankPage[] = [
  make(
    "hdfc-bank",
    "HDFC Bank",
    "HDFC",
    "Date, Narration, Withdrawal Amount and Deposit Amount, using the transaction date rather than the value date",
    "HDFC Bank's e-statement PDF is read directly, page by page, and the closing balance is checked against the rows.",
  ),
  make(
    "icici-bank",
    "ICICI Bank",
    "ICICI",
    "Transaction Date, Transaction Remarks, Withdrawal Amount (INR) and Deposit Amount (INR)",
    "ICICI Bank PDF statements with an Amount column marked DR or CR are read directly, and the running balance is checked.",
  ),
  make(
    "sbi",
    "State Bank of India",
    "SBI",
    "Txn Date, Description, Debit and Credit",
    "SBI PDF statements with Debit and Credit columns are read directly, and the running balance is checked.",
  ),
  make(
    "axis-bank",
    "Axis Bank",
    "Axis",
    "Tran Date, Particulars, DR and CR",
    "Axis Bank PDF statements are read directly, and the running balance is checked against each row.",
  ),
  make(
    "kotak-bank",
    "Kotak Mahindra Bank",
    "Kotak",
    "Date, Description, Debit and Credit",
    "Kotak Mahindra Bank PDF statements with Debit and Credit columns are read directly, and the running balance is checked.",
  ),
];

export const bankPageBySlug = (slug: string) => BANK_PAGES.find((p) => p.slug === slug);
