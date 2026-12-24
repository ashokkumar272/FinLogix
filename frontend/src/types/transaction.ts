export interface Transaction {
  id: string;
  /** Local yyyy-mm-dd string for date inputs and day grouping */
  date: string;
  /** Full ISO timestamp (UTC) from backend for accurate time display and sorting */
  createdAt: string;
  amount: number;
  category: string;
  notes: string;
  type: 'income' | 'expense';
  audio_memo_filename?: string;
}

export type TransactionFilter = 'all' | 'income' | 'expense';
