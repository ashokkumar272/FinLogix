import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Transaction, TransactionFilter } from '../types/transaction';
import TransactionTabs from '../components/TransactionTabs';
import TransactionList from '../components/TransactionList';
import { transactionService } from '../services/transactionService';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatCurrency,
  formatNet,
  getCategoryMeta,
  parseServerDate,
  toDateInputValue,
} from '../utils/format';
import {
  Alert,
  Card,
  EmptyState,
  PageHeader,
  PageLoader,
  buttonClass,
} from '../components/ui';

type ListPeriod = 'all' | 'this_month' | 'last_month' | 'last_30' | 'this_year';

const Transactions: React.FC = () => {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [activeTab, setActiveTab] = useState<TransactionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState<ListPeriod>('all');

  useEffect(() => {
    loadTransactions();
  }, []);

  const loadTransactions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await transactionService.getTransactions();
      setTransactions(response.transactions);
    } catch (err) {
      console.error('Error loading transactions:', err);
      setError('Failed to load transactions. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset category filter if it doesn't belong to the newly chosen type tab
  useEffect(() => {
    if (categoryFilter === 'all') return;
    if (
      activeTab === 'income' &&
      !(INCOME_CATEGORIES as readonly string[]).includes(categoryFilter)
    ) {
      setCategoryFilter('all');
    } else if (
      activeTab === 'expense' &&
      !(EXPENSE_CATEGORIES as readonly string[]).includes(categoryFilter)
    ) {
      setCategoryFilter('all');
    }
  }, [activeTab, categoryFilter]);

  const availableCategories = useMemo(() => {
    if (activeTab === 'income') return [...INCOME_CATEGORIES];
    if (activeTab === 'expense') return [...EXPENSE_CATEGORIES];
    return [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  }, [activeTab]);

  // Period + search + category filtered base (used for tab counts too)
  const baseFiltered = useMemo(() => {
    const now = new Date();
    const todayStr = toDateInputValue(now);

    let startStr: string | null = null;
    let endStr: string | null = null;

    if (periodFilter === 'this_month') {
      startStr = toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1));
      endStr = todayStr;
    } else if (periodFilter === 'last_month') {
      const firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      startStr = toDateInputValue(firstLastMonth);
      endStr = toDateInputValue(endLastMonth);
    } else if (periodFilter === 'last_30') {
      const thirtyAgo = new Date(now);
      thirtyAgo.setDate(now.getDate() - 30);
      startStr = toDateInputValue(thirtyAgo);
      endStr = todayStr;
    } else if (periodFilter === 'this_year') {
      startStr = toDateInputValue(new Date(now.getFullYear(), 0, 1));
      endStr = todayStr;
    }

    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (startStr && tx.date < startStr) return false;
      if (endStr && tx.date > endStr) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const meta = getCategoryMeta(tx.category);
        const hay = `${tx.notes} ${tx.category} ${meta.label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, periodFilter, categoryFilter, searchQuery]);

  const tabCounts = useMemo(
    () => ({
      all: baseFiltered.length,
      income: baseFiltered.filter((t) => t.type === 'income').length,
      expense: baseFiltered.filter((t) => t.type === 'expense').length,
    }),
    [baseFiltered]
  );

  const sortedTransactions = useMemo(() => {
    const byType =
      activeTab === 'all'
        ? baseFiltered
        : baseFiltered.filter((t) => t.type === activeTab);

    return [...byType].sort(
      (a, b) =>
        parseServerDate(b.createdAt || b.date).getTime() -
        parseServerDate(a.createdAt || a.date).getTime()
    );
  }, [baseFiltered, activeTab]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expenses = 0;
    sortedTransactions.forEach((tx) => {
      if (tx.type === 'income') income += tx.amount;
      else expenses += tx.amount;
    });
    return { income, expenses, net: income - expenses };
  }, [sortedTransactions]);

  const hasActiveFilters =
    activeTab !== 'all' ||
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    periodFilter !== 'all';

  const clearFilters = () => {
    setActiveTab('all');
    setSearchQuery('');
    setCategoryFilter('all');
    setPeriodFilter('all');
  };

  const handleEditTransaction = (transaction: Transaction) => {
    navigate('/add-transaction', {
      state: { transaction, mode: 'edit', from: '/transactions' },
    });
  };

  const handleDeleteTransaction = async (id: string) => {
    const previous = transactions;
    setTransactions((curr) => curr.filter((t) => t.id !== id));
    try {
      await transactionService.deleteTransaction(id);
    } catch (err) {
      console.error('Error deleting transaction:', err);
      setTransactions(previous);
      setError('Failed to delete transaction. Please try again.');
    }
  };

  if (isLoading) {
    return <PageLoader label="Loading transactions..." />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Transactions"
        subtitle={
          hasActiveFilters
            ? `Showing ${sortedTransactions.length} of ${transactions.length} transactions`
            : `${transactions.length} ${
                transactions.length === 1 ? 'transaction' : 'transactions'
              } recorded`
        }
        actions={
          <Link
            to="/add-transaction"
            state={{ from: '/transactions' }}
            className={buttonClass('primary', 'md')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Add transaction
          </Link>
        }
      />

      {error && (
        <Alert
          variant="error"
          message={error}
          onDismiss={() => setError(null)}
          className="mb-6"
        />
      )}

      {transactions.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            }
            title="No transactions yet"
            description="Record your first income or expense to start tracking your cash flow."
            action={
              <Link
                to="/add-transaction"
                state={{ from: '/transactions' }}
                className={buttonClass('primary', 'md')}
              >
                Add your first transaction
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          {/* Filter Toolbar */}
          <Card className="p-4 mb-5 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Type tabs */}
              <div className="overflow-x-auto">
                <TransactionTabs
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  counts={tabCounts}
                />
              </div>

              {/* Search input */}
              <div className="relative flex-1 lg:max-w-xs">
                <svg
                  className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                  />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes or category..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-gray-950/80 border border-gray-800 rounded-xl text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-gray-800/70">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-950/80 border border-gray-800 rounded-xl text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                >
                  <option value="all">All categories</option>
                  {availableCategories.map((cat) => {
                    const meta = getCategoryMeta(cat);
                    return (
                      <option key={cat} value={cat}>
                        {meta.icon} {meta.label}
                      </option>
                    );
                  })}
                </select>

                <select
                  aria-label="Filter by period"
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value as ListPeriod)}
                  className="px-3 py-1.5 text-xs font-medium bg-gray-950/80 border border-gray-800 rounded-xl text-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                >
                  <option value="all">All time</option>
                  <option value="this_month">This month</option>
                  <option value="last_month">Last month</option>
                  <option value="last_30">Last 30 days</option>
                  <option value="this_year">This year</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-medium text-indigo-400 hover:text-indigo-300 px-2 py-1"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {/* Filtered Summary Strip */}
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="text-gray-400">
                  Income:{' '}
                  <strong className="text-emerald-400 font-semibold tabular-nums">
                    {formatCurrency(filteredTotals.income)}
                  </strong>
                </span>
                <span className="text-gray-400">
                  Expenses:{' '}
                  <strong className="text-rose-400 font-semibold tabular-nums">
                    {formatCurrency(filteredTotals.expenses)}
                  </strong>
                </span>
                <span className="text-gray-400">
                  Net:{' '}
                  <strong
                    className={`font-semibold tabular-nums ${
                      filteredTotals.net >= 0 ? 'text-gray-100' : 'text-rose-400'
                    }`}
                  >
                    {formatNet(filteredTotals.net)}
                  </strong>
                </span>
              </div>
            </div>
          </Card>

          {/* Grouped List or Filter Empty State */}
          {sortedTransactions.length === 0 ? (
            <Card className="p-8">
              <EmptyState
                icon={
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                    />
                  </svg>
                }
                title="No matching transactions"
                description="Try adjusting your search query, category, or period filter."
                action={
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={buttonClass('secondary', 'sm')}
                  >
                    Clear filters
                  </button>
                }
              />
            </Card>
          ) : (
            <TransactionList
              transactions={sortedTransactions}
              onEdit={handleEditTransaction}
              onDelete={handleDeleteTransaction}
            />
          )}
        </>
      )}
    </div>
  );
};

export default Transactions;
