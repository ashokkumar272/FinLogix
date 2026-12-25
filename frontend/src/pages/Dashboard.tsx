import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Transaction } from '../types/transaction';
import { dashboardService, DashboardSummary } from '../services/dashboardService';
import { useAuth } from '../contexts/AuthContext';
import PersonalizedAdvice from '../components/PersonalizedAdvice';
import PeriodSelector from '../components/PeriodSelector';
import WeeklyReview from '../components/WeeklyReview';
import TransactionItem from '../components/TransactionItem';
import {
  CustomRange,
  PeriodKey,
  describePeriod,
  formatCurrency,
  formatDayLabel,
  formatNet,
  getCategoryMeta,
  getGreeting,
  getPeriodRange,
  parseServerDate,
} from '../utils/format';
import {
  Alert,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
  StatCard,
  buttonClass,
} from '../components/ui';

const DASHBOARD_PERIODS: PeriodKey[] = ['today', 'week', 'month', 'custom'];

interface CategorySlice {
  category: string;
  amount: number;
  percentage: number;
}

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [customRange, setCustomRange] = useState<CustomRange>({ start: '', end: '' });

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [topCategories, setTopCategories] = useState<CategorySlice[]>([]);
  const [currentMonthExpenses, setCurrentMonthExpenses] = useState<number>(0);

  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(
    async (rangeParams: { start_date?: string; end_date?: string }) => {
      try {
        setIsRefreshing(true);
        setError(null);

        const thisMonthRange = getPeriodRange('month') || {};
        const isCurrentMonthSelected =
          rangeParams.start_date === thisMonthRange.start_date &&
          rangeParams.end_date === thisMonthRange.end_date;

        const [summaryRes, txRes, catRes, monthSummaryRes] = await Promise.all([
          dashboardService.getSummary(rangeParams),
          dashboardService.getTransactions(rangeParams),
          dashboardService.getCategoryBreakdown({ ...rangeParams, type: 'expense' }),
          isCurrentMonthSelected
            ? Promise.resolve(null)
            : dashboardService.getSummary(thisMonthRange),
        ]);

        setSummary(summaryRes);
        setTransactions(txRes.transactions);
        setTopCategories(
          [...(catRes.breakdown || [])]
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 5)
        );
        setCurrentMonthExpenses(
          isCurrentMonthSelected
            ? summaryRes.summary.total_expenses
            : monthSummaryRes?.summary.total_expenses ?? 0
        );
      } catch (err) {
        console.error('Error loading dashboard data:', err);
        setError('Failed to load dashboard data. Please try again.');
      } finally {
        setInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  // Load when preset period changes
  useEffect(() => {
    if (period === 'custom') return;
    const range = getPeriodRange(period);
    if (range) {
      loadDashboardData(range);
    }
  }, [period, user, loadDashboardData]);

  // Debounced load for custom date range once both dates are valid
  useEffect(() => {
    if (period !== 'custom') return;
    const range = getPeriodRange('custom', customRange);
    if (!range) return;
    const timer = window.setTimeout(() => {
      loadDashboardData(range);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [period, customRange, loadDashboardData]);

  const handleManualRefresh = () => {
    const range = getPeriodRange(period, customRange);
    if (range) loadDashboardData(range);
  };

  const totals = useMemo(() => {
    if (summary) {
      return {
        income: summary.summary.total_income,
        expenses: summary.summary.total_expenses,
        net: summary.summary.balance,
        count: summary.summary.transaction_count,
      };
    }
    let income = 0;
    let expenses = 0;
    transactions.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else expenses += t.amount;
    });
    return {
      income,
      expenses,
      net: income - expenses,
      count: transactions.length,
    };
  }, [summary, transactions]);

  const typeCounts = useMemo(() => {
    let incomeCount = 0;
    let expenseCount = 0;
    transactions.forEach((t) => {
      if (t.type === 'income') incomeCount += 1;
      else expenseCount += 1;
    });
    return { incomeCount, expenseCount };
  }, [transactions]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort(
        (a, b) =>
          parseServerDate(b.createdAt || b.date).getTime() -
          parseServerDate(a.createdAt || a.date).getTime()
      )
      .slice(0, 6);
  }, [transactions]);

  const periodDescription = describePeriod(period, customRange);
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  // Monthly budget progress (always compared against THIS month's expenses)
  const budgetGoal = user?.budget_goal && user.budget_goal > 0 ? user.budget_goal : null;
  const budgetPct = budgetGoal ? (currentMonthExpenses / budgetGoal) * 100 : 0;
  const isOverBudget = budgetGoal ? currentMonthExpenses > budgetGoal : false;
  const isNearBudget = budgetGoal ? !isOverBudget && budgetPct >= 80 : false;

  const currentMonthName = new Date().toLocaleDateString('en-US', {
    month: 'long',
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header with compact PeriodSelector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Overview for <span className="text-slate-800 font-medium">{periodDescription}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PeriodSelector
            options={DASHBOARD_PERIODS}
            value={period}
            onChange={(next) => {
              setPeriod(next);
              if (next !== 'custom') setCustomRange({ start: '', end: '' });
            }}
            customRange={customRange}
            onCustomRangeChange={setCustomRange}
          />
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
            className="p-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-950 transition-colors disabled:opacity-50"
          >
            <svg
              className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-indigo-700' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>
      </div>

      {error && (
        <Alert
          variant="error"
          message={error}
          onDismiss={() => setError(null)}
          className="mb-6"
        />
      )}

      <div
        className={`space-y-6 transition-opacity duration-150 ${
          isRefreshing && !initialLoading ? 'opacity-75' : 'opacity-100'
        }`}
      >
        {/* KPI Row */}
        <div className="dashboard-stats grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
          <StatCard
            label="Net Cash Flow"
            value={formatNet(totals.net)}
            hint={`${totals.count} total ${
              totals.count === 1 ? 'transaction' : 'transactions'
            } · ${periodDescription}`}
            tone="brand"
            loading={initialLoading}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
                />
              </svg>
            }
          />
          <StatCard
            label="Income"
            value={formatCurrency(totals.income)}
            hint={`${typeCounts.incomeCount} ${
              typeCounts.incomeCount === 1 ? 'entry' : 'entries'
            } · ${periodDescription}`}
            tone="income"
            loading={initialLoading}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 11l5-5m0 0l5 5m-5-5v12"
                />
              </svg>
            }
          />

          <StatCard
            label="Expenses"
            value={formatCurrency(totals.expenses)}
            hint={`${typeCounts.expenseCount} ${
              typeCounts.expenseCount === 1 ? 'entry' : 'entries'
            } · ${periodDescription}`}
            tone="expense"
            loading={initialLoading}
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 13l-5 5m0 0l-5-5m5 5V6"
                />
              </svg>
            }
          />


        </div>

        {process.env.REACT_APP_DASHBOARD_DESIGN !== 'original' &&
          new URLSearchParams(window.location.search).get('design') !== 'original' && (
          <WeeklyReview key={user?.id} refreshDashboard={handleManualRefresh} />
        )}

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Recent Transactions */}
          <Card className="p-6 lg:col-span-7 flex flex-col">
            <CardHeader
              title="Recent Transactions"
              subtitle={`Latest activity in ${periodDescription.toLowerCase()}`}
              action={
                <div className="flex items-center gap-2">
                  <Link
                    to="/add-transaction"
                    state={{ from: '/dashboard' }}
                    className={buttonClass('secondary', 'sm')}
                  >
                    + Add
                  </Link>
                  <Link
                    to="/transactions"
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-700 px-2 py-1"
                  >
                    View all →
                  </Link>
                </div>
              }
            />

            {initialLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : recentTransactions.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState
                  icon={
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                      />
                    </svg>
                  }
                  title="No transactions in this period"
                  description="Record an expense or income to see your activity right here."
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/add-transaction"
                        state={{ from: '/dashboard', initialType: 'expense' }}
                        className={buttonClass('primary', 'sm')}
                      >
                        + Log expense
                      </Link>
                      <Link
                        to="/add-transaction"
                        state={{ from: '/dashboard', initialType: 'income' }}
                        className={buttonClass('secondary', 'sm')}
                      >
                        + Log income
                      </Link>
                    </div>
                  }
                />
              </div>
            ) : (
              <div className="space-y-2">
                {recentTransactions.map((tx) => {
                  const dayLabel = formatDayLabel(new Date(`${tx.date}T00:00:00`));
                  return (
                    <div key={tx.id} className="relative">
                      <TransactionItem
                        transaction={{
                          ...tx,
                          notes: tx.notes ? `${dayLabel} · ${tx.notes}` : dayLabel,
                        }}
                        compact
                        onEdit={() =>
                          navigate('/add-transaction', {
                            state: {
                              transaction: tx,
                              mode: 'edit',
                              from: '/dashboard',
                            },
                          })
                        }
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Right: Monthly Budget + Top Spending Categories */}
          <div className="lg:col-span-5 space-y-6">
            {/* Monthly Budget Card — always tracks current calendar month */}
            <Card className="p-6">
              <CardHeader
                title="Monthly Budget"
                subtitle={`${currentMonthName} spending vs. monthly target`}
                action={
                  <Link
                    to="/profile#budget"
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-700"
                  >
                    {budgetGoal ? 'Edit goal' : 'Set goal →'}
                  </Link>
                }
              />

              {initialLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : budgetGoal ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-2xl font-bold text-slate-950 tabular-nums">
                        {formatCurrency(currentMonthExpenses)}
                      </span>
                      <span className="text-xs text-slate-600 ml-1.5">
                        of {formatCurrency(budgetGoal)}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-semibold tabular-nums px-2 py-0.5 rounded-full ${
                        isOverBudget
                          ? 'bg-rose-500/15 text-rose-700'
                          : isNearBudget
                          ? 'bg-amber-500/15 text-amber-700'
                          : 'bg-emerald-500/15 text-emerald-700'
                      }`}
                    >
                      {budgetPct.toFixed(0)}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOverBudget
                          ? 'bg-rose-500'
                          : isNearBudget
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(budgetPct, 100)}%` }}
                    />
                  </div>

                  <p
                    className={`text-xs font-medium ${
                      isOverBudget
                        ? 'text-rose-700'
                        : isNearBudget
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {isOverBudget
                      ? `Over budget by ${formatCurrency(currentMonthExpenses - budgetGoal)}`
                      : `${formatCurrency(
                          budgetGoal - currentMonthExpenses
                        )} remaining for ${currentMonthName}`}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">No monthly goal set</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Set a target to track monthly burn and unlock tailored AI coaching.
                    </p>
                  </div>
                  <Link
                    to="/profile#budget"
                    className={buttonClass('primary', 'sm', 'flex-shrink-0')}
                  >
                    Set goal
                  </Link>
                </div>
              )}
            </Card>

            {/* Top Spending Categories */}
            <Card className="p-6">
              <CardHeader
                title="Top Spending Categories"
                subtitle={`Where expenses went (${periodDescription.toLowerCase()})`}
                action={
                  <Link
                    to="/insights"
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-700"
                  >
                    See insights →
                  </Link>
                }
              />

              {initialLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                  <Skeleton className="h-8" />
                </div>
              ) : topCategories.length === 0 ? (
                <p className="text-xs text-slate-600 py-4 text-center">
                  No expenses recorded for {periodDescription.toLowerCase()}.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {topCategories.map((item) => {
                    const meta = getCategoryMeta(item.category);
                    return (
                      <div key={item.category} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 font-medium text-slate-800">
                            <span>{meta.icon}</span>
                            <span>{meta.label}</span>
                          </span>
                          <span className="tabular-nums text-slate-700">
                            <strong className="font-semibold text-slate-950">
                              {formatCurrency(item.amount)}
                            </strong>{' '}
                            <span className="text-slate-500">
                              ({item.percentage.toFixed(0)}%)
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(Math.max(item.percentage, 3), 100)}%`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Full-width AI Budget Coach */}
        <PersonalizedAdvice monthlyBudgetGoal={user?.budget_goal} />
      </div>
    </div>
  );
};

export default Dashboard;
