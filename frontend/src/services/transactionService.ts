import api from './api';
import { Transaction } from '../types/transaction';
import { parseServerDate, toDateInputValue } from '../utils/format';

export interface BackendTransaction {
  id: number;
  amount: number;
  note: string;
  category: string;
  type: 'income' | 'expense';
  created_at: string;
  updated_at: string;
  audio_memo_filename?: string;
}

export interface CreateTransactionPayload {
  amount: number;
  category: string;
  notes: string;
  type: 'income' | 'expense';
  /** ISO-8601 timestamp representing the user's chosen date & time */
  date?: string;
}

// Shared helper to convert backend transaction to frontend format
export const convertBackendTransaction = (
  backendTransaction: BackendTransaction
): Transaction => {
  const parsed = parseServerDate(backendTransaction.created_at);
  return {
    id: backendTransaction.id.toString(),
    amount: backendTransaction.amount,
    category: backendTransaction.category,
    notes: backendTransaction.note || '',
    type: backendTransaction.type,
    date: toDateInputValue(parsed),
    createdAt: parsed.toISOString(),
    audio_memo_filename: backendTransaction.audio_memo_filename,
  };
};

const toBackendJson = (transaction: CreateTransactionPayload) => ({
  amount: transaction.amount,
  note: transaction.notes,
  category: transaction.category,
  type: transaction.type,
  ...(transaction.date ? { date: transaction.date } : {}),
});

const toBackendFormData = (transaction: CreateTransactionPayload, audioBlob?: Blob): FormData => {
  const formData = new FormData();
  formData.append('amount', transaction.amount.toString());
  formData.append('note', transaction.notes);
  formData.append('category', transaction.category);
  formData.append('type', transaction.type);
  if (transaction.date) {
    formData.append('date', transaction.date);
  }
  if (audioBlob) {
    const ext =
      audioBlob instanceof File && audioBlob.name.includes('.')
        ? audioBlob.name.split('.').pop()
        : audioBlob.type.includes('webm')
        ? 'webm'
        : audioBlob.type.includes('mp3') || audioBlob.type.includes('mpeg')
        ? 'mp3'
        : audioBlob.type.includes('ogg')
        ? 'ogg'
        : 'wav';
    formData.append('audio_memo', audioBlob, `audio_memo.${ext}`);
  }
  return formData;
};

export const transactionService = {
  async changeCategory(id: number, category: string, week: string) {
    await api.put(`/transactions/${id}`, { category, review_week: week });
  },

  async getTransactions(): Promise<{ transactions: Transaction[] }> {
    const response = await api.get('/transactions');
    return {
      transactions: response.data.transactions.map(convertBackendTransaction),
    };
  },

  async createTransaction(transaction: CreateTransactionPayload): Promise<Transaction> {
    const response = await api.post('/transactions', toBackendJson(transaction));
    return convertBackendTransaction(response.data.transaction);
  },

  async createTransactionWithAudio(
    transaction: CreateTransactionPayload,
    audioBlob?: Blob
  ): Promise<Transaction> {
    if (!audioBlob) {
      return transactionService.createTransaction(transaction);
    }
    const formData = toBackendFormData(transaction, audioBlob);
    const response = await api.post('/transactions', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return convertBackendTransaction(response.data.transaction);
  },

  async updateTransaction(
    id: string,
    transaction: CreateTransactionPayload
  ): Promise<Transaction> {
    const response = await api.put(`/transactions/${id}`, toBackendJson(transaction));
    return convertBackendTransaction(response.data.transaction);
  },

  async updateTransactionWithAudio(
    id: string,
    transaction: CreateTransactionPayload,
    audioBlob?: Blob
  ): Promise<Transaction> {
    if (!audioBlob) {
      return transactionService.updateTransaction(id, transaction);
    }
    const formData = toBackendFormData(transaction, audioBlob);
    const response = await api.put(`/transactions/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return convertBackendTransaction(response.data.transaction);
  },

  async deleteTransaction(id: string): Promise<void> {
    await api.delete(`/transactions/${id}`);
  },

  async getAudioMemo(id: string): Promise<string> {
    const response = await api.get(`/transactions/${id}/audio`, {
      responseType: 'blob',
    });
    return URL.createObjectURL(response.data);
  },

  async deleteAudioMemo(id: string): Promise<void> {
    await api.delete(`/transactions/${id}/audio`);
  },
};

export default transactionService;
