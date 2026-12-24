import api from './api';
import { Transaction } from '../types/transaction';
import { BackendTransaction, convertBackendTransaction } from './transactionService';

export interface DashboardSummary {
  summary: {
    total_income: number;
    total_expenses: number;
    balance: number;
    transaction_count: number;
  };
  recent_transactions: Transaction[];
}

export interface DateRangeParams {
  start_date?: string;
  end_date?: string;
}

const buildQuery = (params?: Record<string, string | number | undefined>): string => {
  if (!params) return '';
  const queryParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== '') {
      queryParams.append(key, String(val));
    }
  });
  const qs = queryParams.toString();
  return qs ? `?${qs}` : '';
};

export const dashboardService = {
  async getSummary(params?: DateRangeParams): Promise<DashboardSummary> {
    const response = await api.get(`/dashboard/summary${buildQuery(params as Record<string, string | undefined>)}`);
    return {
      summary: response.data.summary,
      recent_transactions: (response.data.recent_transactions || []).map(
        (t: BackendTransaction) => convertBackendTransaction(t)
      ),
    };
  },

  async getTransactions(params?: DateRangeParams): Promise<{ transactions: Transaction[] }> {
    const response = await api.get(
      `/dashboard/transactions${buildQuery(params as Record<string, string | undefined>)}`
    );
    return {
      transactions: (response.data.transactions || []).map((t: BackendTransaction) =>
        convertBackendTransaction(t)
      ),
    };
  },

  async getCategoryBreakdown(
    params?: DateRangeParams & { type?: 'income' | 'expense' }
  ): Promise<{
    breakdown: Array<{
      category: string;
      amount: number;
      percentage: number;
    }>;
    total_amount: number;
    type: string;
  }> {
    const response = await api.get(
      `/dashboard/category-breakdown${buildQuery(params as Record<string, string | undefined>)}`
    );
    return response.data;
  },

  async getMonthlyTrends(params?: DateRangeParams & { year?: number }): Promise<{
    trends: Array<{
      month: number;
      month_name: string;
      income: number;
      expenses: number;
      balance: number;
    }>;
    year: number;
  }> {
    const response = await api.get(
      `/dashboard/monthly-trends${buildQuery(params as Record<string, string | number | undefined>)}`
    );
    return response.data;
  },

  async getStats(params?: DateRangeParams): Promise<{
    stats: {
      this_month?: {
        income: number;
        expenses: number;
        balance: number;
      };
      last_month?: {
        income: number;
        expenses: number;
        balance: number;
      };
      changes?: {
        income_change: number;
        expense_change: number;
      };
      date_range?: {
        start_date: string;
        end_date: string;
        income: number;
        expenses: number;
        balance: number;
      };
      insights: {
        highest_expense_category: string | null;
        highest_expense_amount: number;
        average_transaction_amount: number;
      };
    };
  }> {
    const response = await api.get(
      `/dashboard/stats${buildQuery(params as Record<string, string | undefined>)}`
    );
    return response.data;
  },
};

export default dashboardService;
