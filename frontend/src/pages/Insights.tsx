import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { dashboardService } from '../services/dashboardService';
import PeriodSelector from '../components/PeriodSelector';
import {
  CustomRange,
  PeriodKey,
  describePeriod,
  formatCompactCurrency,
  formatCurrency,
  formatNet,
  formatPercent,
  getCategoryMeta,
  getPeriodRange,
} from '../utils/format';
import {
  Alert,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
  StatCard,
} from '../components/ui';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const INSIGHTS_PERIODS: PeriodKey[] = ['month', 'quarter', 'year', 'custom'];

interface CategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
}

interface MonthlyTrend {
  month: number;
  month_name: string;
  income: number;
  expenses: number;
  balance: number;
}

interface StatsPayload {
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
}

const CategoryBreakdownSection: React.FC<{
  items: CategoryBreakdown[];
  emptyMessage: string;
}> = ({ items, emptyMessage }) => {
  const sorted = useMemo(
    () => [...items].sort((a, b) => b.amount - a.amount),
    [items]
  );

  if (sorted.length === 0) {
    return (
      <EmptyState
        title={emptyMessage}
        description="Transactions recorded in this period will appear here by category."
      />
    );
  }

  const chartData = {
    labels: sorted.map((item) => getCategoryMeta(item.category).label),
    datasets: [
      {
        data: sorted.map((item) => item.amount),
        backgroundColor: sorted.map((item) => getCategoryMeta(item.category).color),
        borderColor: '#fff',
        borderWidth: 2,
        hoverOffset: 4,
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#030712',
        borderColor: '#374151',
        borderWidth: 1,
        titleColor: '#f9fafb',
        bodyColor: '#d1d5db',
        padding: 10,
      },
    },
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      <div className="md:col-span-5 h-56 relative">
        <Doughnut data={chartData} options={doughnutOptions} />
      </div>

      <div className="md:col-span-7 space-y-3 max-h-64 overflow-y-auto pr-1">
        {sorted.map((item) => {
          const meta = getCategoryMeta(item.category);
          return (
            <div key={item.category} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>{meta.icon}</span>
                  <span>{meta.label}</span>
                </span>
                <span className="tabular-nums text-slate-700">
                  <strong className="text-slate-950 font-semibold">
                    {formatCurrency(item.amount)}
                  </strong>{' '}
                  <span className="text-slate-500">({item.percentage.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(Math.max(item.percentage, 2), 100)}%`,
                    backgroundColor: meta.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Insights: React.FC = () => {
  const { user } = useAuth();

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [customRange, setCustomRange] = useState<CustomRange>({ start: '', end: '' });

  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Period-scoped data
  const [incomeTotal, setIncomeTotal] = useState(0);
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [expenseBreakdown, setExpenseBreakdown] = useState<CategoryBreakdown[]>([]);
  const [incomeBreakdown, setIncomeBreakdown] = useState<CategoryBreakdown[]>([]);
  const [rangeStats, setRangeStats] = useState<StatsPayload | null>(null);

  // Month-over-month comparison & yearly monthly trends (independent of single-month range bug)
  const [momStats, setMomStats] = useState<StatsPayload | null>(null);
  const [monthlyTrends, setMonthlyTrends] = useState<MonthlyTrend[]>([]);

  const loadInsightsData = useCallback(
    async (rangeParams: { start_date?: string; end_date?: string }) => {
      try {
        setIsRefreshing(true);
        setError(null);

        const now = new Date();
        const trendYear = rangeParams.end_date
          ? Number(rangeParams.end_date.slice(0, 4)) || now.getFullYear()
          : now.getFullYear();

        const [
          summaryRes,
          expenseRes,
          incomeRes,
          rangeStatsRes,
          momStatsRes,
          trendsRes,
        ] = await Promise.all([
          dashboardService.getSummary(rangeParams),
          dashboardService.getCategoryBreakdown({ ...rangeParams, type: 'expense' }),
          dashboardService.getCategoryBreakdown({ ...rangeParams, type: 'income' }),
          dashboardService.getStats(rangeParams),
          dashboardService.getStats(), // No range -> returns current vs last month deltas!
          dashboardService.getMonthlyTrends({ year: trendYear }),
        ]);

        setIncomeTotal(summaryRes.summary.total_income);
        setExpenseTotal(summaryRes.summary.total_expenses);
        setExpenseBreakdown(expenseRes.breakdown || []);
        setIncomeBreakdown(incomeRes.breakdown || []);
        setRangeStats(rangeStatsRes.stats);
        setMomStats(momStatsRes.stats);

        // Cut off future months in the current year so empty future months don't plot as zeros
        const maxMonth =
          trendYear === now.getFullYear() ? now.getMonth() + 1 : 12;
        setMonthlyTrends(
          (trendsRes.trends || []).filter((m) => m.month <= maxMonth)
        );
      } catch (err) {
        console.error('Error loading insights data:', err);
        setError('Failed to load financial insights. Please try again.');
      } finally {
        setInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (period === 'custom') return;
    const range = getPeriodRange(period);
    if (range) loadInsightsData(range);
  }, [period, user, loadInsightsData]);

  useEffect(() => {
    if (period !== 'custom') return;
    const range = getPeriodRange('custom', customRange);
    if (!range) return;
    const timer = window.setTimeout(() => {
      loadInsightsData(range);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [period, customRange, loadInsightsData]);

  const netSavings = incomeTotal - expenseTotal;
  const savingsRate = incomeTotal > 0 ? (netSavings / incomeTotal) * 100 : null;
  const periodDescription = describePeriod(period, customRange);

  const activeMonths = useMemo(
    () => monthlyTrends.filter((m) => m.income > 0 || m.expenses > 0),
    [monthlyTrends]
  );

  const trendHighlights = useMemo(() => {
    if (activeMonths.length === 0) return null;
    const bestSavings = activeMonths.reduce((a, b) => (b.balance > a.balance ? b : a));
    const highestExpense = activeMonths.reduce((a, b) =>
      b.expenses > a.expenses ? b : a
    );
    return { bestSavings, highestExpense };
  }, [activeMonths]);

  const trendsChartData = useMemo(
    () => ({
      labels: monthlyTrends.map((t) => t.month_name.slice(0, 3)),
      datasets: [
        {
          label: 'Income',
          data: monthlyTrends.map((t) => t.income),
          backgroundColor: '#10b981',
          borderRadius: 6,
          maxBarThickness: 28,
        },
        {
          label: 'Expenses',
          data: monthlyTrends.map((t) => t.expenses),
          backgroundColor: '#f43f5e',
          borderRadius: 6,
          maxBarThickness: 28,
        },
      ],
    }),
    [monthlyTrends]
  );

  const trendsChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'end' as const,
        labels: {
          color: '#475569',
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle' as const,
        },
      },
      tooltip: {
        backgroundColor: '#030712',
        borderColor: '#374151',
        borderWidth: 1,
        titleColor: '#f9fafb',
        bodyColor: '#d1d5db',
        padding: 10,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#64748b', font: { size: 11 } },
      },
      y: {
        grid: { color: 'rgba(55, 65, 81, 0.1)' },
        ticks: {
          color: '#64748b',
          font: { size: 11 },
          callback: (val: string | number) => formatCompactCurrency(Number(val)),
        },
      },
    },
  };

  // Build prioritized, data-driven takeaways
  const takeaways = useMemo(() => {
    const list: Array<{
      tone: 'good' | 'warn' | 'tip';
      title: string;
      detail: string;
    }> = [];

    if (savingsRate !== null) {
      if (savingsRate >= 20) {
        list.push({
          tone: 'good',
          title: `Strong ${savingsRate.toFixed(1)}% savings rate`,
          detail: `You retained ${formatCurrency(
            netSavings
          )} of your income in ${periodDescription.toLowerCase()}.`,
        });
      } else if (savingsRate >= 0) {
        list.push({
          tone: 'tip',
          title: `Savings rate at ${savingsRate.toFixed(1)}%`,
          detail:
            'Aiming for 20% gives healthy breathing room — review your top expense category for quick wins.',
        });
      } else {
        list.push({
          tone: 'warn',
          title: 'Expenses exceeded income',
          detail: `Outflows were ${formatCurrency(
            Math.abs(netSavings)
          )} higher than income during ${periodDescription.toLowerCase()}.`,
        });
      }
    }

    const expDelta = momStats?.changes?.expense_change;
    if (typeof expDelta === 'number' && expDelta !== 0) {
      if (expDelta > 10) {
        list.push({
          tone: 'warn',
          title: `Monthly spending up ${formatPercent(expDelta)}`,
          detail:
            'Current-month expenses are pacing noticeably higher than last month.',
        });
      } else if (expDelta < 0) {
        list.push({
          tone: 'good',
          title: `Monthly spending down ${Math.abs(expDelta).toFixed(1)}%`,
          detail: 'You spent less so far this month compared to last month.',
        });
      }
    }

    const topCat = rangeStats?.insights?.highest_expense_category;
    const topAmt = rangeStats?.insights?.highest_expense_amount || 0;
    if (topCat && topAmt > 0) {
      const meta = getCategoryMeta(topCat);
      const share = expenseTotal > 0 ? ((topAmt / expenseTotal) * 100).toFixed(0) : '0';
      list.push({
        tone: 'tip',
        title: `${meta.icon} ${meta.label} is your #1 expense`,
        detail: `${formatCurrency(topAmt)} (${share}% of spending in ${periodDescription.toLowerCase()}).`,
      });
    }

    if (!user?.budget_goal) {
      list.push({
        tone: 'tip',
        title: 'Set a monthly budget target',
        detail:
          'Add a monthly budget goal in Profile & Settings to track burn rate on your Dashboard.',
      });
    }

    return list;
  }, [
    savingsRate,
    netSavings,
    periodDescription,
    momStats,
    rangeStats,
    expenseTotal,
    user?.budget_goal,
  ]);

  const incomeDelta = momStats?.changes?.income_change ?? 0;
  const expenseDelta = momStats?.changes?.expense_change ?? 0;
  const topExpenseMeta = rangeStats?.insights?.highest_expense_category
    ? getCategoryMeta(rangeStats.insights.highest_expense_category)
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            Financial Insights
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Breakdowns and trends for{' '}
            <span className="text-slate-800 font-medium">{periodDescription}</span>
          </p>
        </div>

        <PeriodSelector
          options={INSIGHTS_PERIODS}
          value={period}
          onChange={(next) => {
            setPeriod(next);
            if (next !== 'custom') setCustomRange({ start: '', end: '' });
          }}
          customRange={customRange}
          onCustomRangeChange={setCustomRange}
        />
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Income"
            value={formatCurrency(incomeTotal)}
            hint={periodDescription}
            tone="income"
            loading={initialLoading}
          />
          <StatCard
            label="Expenses"
            value={formatCurrency(expenseTotal)}
            hint={periodDescription}
            tone="expense"
            loading={initialLoading}
          />
          <StatCard
            label="Net Savings"
            value={formatNet(netSavings)}
            hint={netSavings >= 0 ? 'Positive cash flow' : 'Net deficit'}
            tone={netSavings >= 0 ? 'income' : 'expense'}
            loading={initialLoading}
          />
          <StatCard
            label="Savings Rate"
            value={savingsRate !== null ? `${savingsRate.toFixed(1)}%` : '—'}
            hint={
              savingsRate !== null
                ? 'Share of income kept'
                : 'Log income to compute rate'
            }
            tone={
              savingsRate === null
                ? 'neutral'
                : savingsRate >= 20
                ? 'income'
                : savingsRate >= 0
                ? 'brand'
                : 'expense'
            }
            loading={initialLoading}
          />
        </div>

        {/* Row 2: Spending Breakdown (8 cols) + MoM & Highlights (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="p-6 lg:col-span-8">
            <CardHeader
              title="Spending Breakdown"
              subtitle={`Expenses by category (${periodDescription.toLowerCase()})`}
            />
            {initialLoading ? (
              <Skeleton className="h-56" />
            ) : (
              <CategoryBreakdownSection
                items={expenseBreakdown}
                emptyMessage="No expenses in this period"
              />
            )}
          </Card>

          <div className="lg:col-span-4 space-y-6">
            {/* Month-over-Month Card (always compares current month vs last month) */}
            <Card className="p-6">
              <CardHeader
                title="This Month vs. Last Month"
                subtitle="Calendar month comparison"
              />
              {initialLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-12" />
                  <Skeleton className="h-12" />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
                    <div>
                      <p className="text-xs text-slate-600">Income change</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatCurrency(momStats?.this_month?.income ?? 0)} vs.{' '}
                        {formatCurrency(momStats?.last_month?.income ?? 0)}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                        incomeDelta >= 0
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : 'bg-rose-500/15 text-rose-700'
                      }`}
                    >
                      {formatPercent(incomeDelta)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
                    <div>
                      <p className="text-xs text-slate-600">Expense change</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatCurrency(momStats?.this_month?.expenses ?? 0)} vs.{' '}
                        {formatCurrency(momStats?.last_month?.expenses ?? 0)}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                        expenseDelta <= 0
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : 'bg-rose-500/15 text-rose-700'
                      }`}
                    >
                      {formatPercent(expenseDelta)}
                    </span>
                  </div>
                </div>
              )}
            </Card>

            {/* Period Highlights */}
            <Card className="p-6">
              <CardHeader
                title="Period Highlights"
                subtitle={`Key figures for ${periodDescription.toLowerCase()}`}
              />
              {initialLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10" />
                  <Skeleton className="h-10" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <p className="text-[11px] uppercase tracking-wider text-slate-600">
                      Top Expense
                    </p>
                    {topExpenseMeta ? (
                      <>
                        <p className="text-sm font-semibold text-slate-950 mt-1 truncate">
                          {topExpenseMeta.icon} {topExpenseMeta.label}
                        </p>
                        <p className="text-xs text-rose-700 font-medium tabular-nums mt-0.5">
                          {formatCurrency(
                            rangeStats?.insights.highest_expense_amount ?? 0
                          )}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500 mt-1">None</p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <p className="text-[11px] uppercase tracking-wider text-slate-600">
                      Avg. Entry
                    </p>
                    <p className="text-base font-bold text-slate-950 tabular-nums mt-1">
                      {formatCurrency(
                        rangeStats?.insights.average_transaction_amount ?? 0
                      )}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Per transaction</p>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Row 3: Monthly Trends Bar Chart */}
        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Year-to-Date Monthly Cash Flow
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Monthly income vs. expenses through the current month
              </p>
            </div>

            {trendHighlights && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700">
                  Best net: <strong>{trendHighlights.bestSavings.month_name}</strong> (
                  {formatNet(trendHighlights.bestSavings.balance)})
                </span>
                {trendHighlights.highestExpense.expenses > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700">
                    Peak spend:{' '}
                    <strong>{trendHighlights.highestExpense.month_name}</strong> (
                    {formatCurrency(trendHighlights.highestExpense.expenses)})
                  </span>
                )}
              </div>
            )}
          </div>

          {initialLoading ? (
            <Skeleton className="h-72" />
          ) : activeMonths.length === 0 ? (
            <EmptyState
              title="No monthly trend data yet"
              description="Once you log transactions, monthly income and expense bars will appear here."
            />
          ) : (
            <div className="h-72">
              <Bar data={trendsChartData} options={trendsChartOptions} />
            </div>
          )}
        </Card>

        {/* Row 4: Income Sources (7 cols) + Takeaways & Recommendations (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="p-6 lg:col-span-7">
            <CardHeader
              title="Income Sources"
              subtitle={`Where income came from (${periodDescription.toLowerCase()})`}
            />
            {initialLoading ? (
              <Skeleton className="h-56" />
            ) : (
              <CategoryBreakdownSection
                items={incomeBreakdown}
                emptyMessage="No income recorded in this period"
              />
            )}
          </Card>

          <Card className="p-6 lg:col-span-5">
            <CardHeader
              title="Key Takeaways"
              subtitle="Prioritized signals from your numbers"
              action={
                !user?.budget_goal ? (
                  <Link
                    to="/profile#budget"
                    className="text-xs font-medium text-indigo-700 hover:text-indigo-700"
                  >
                    Set budget →
                  </Link>
                ) : undefined
              }
            />

            {initialLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            ) : takeaways.length === 0 ? (
              <p className="text-xs text-slate-600 py-4">
                Add a few transactions to unlock tailored observations.
              </p>
            ) : (
              <div className="space-y-3">
                {takeaways.map((item, idx) => {
                  const badgeStyles =
                    item.tone === 'good'
                      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30'
                      : item.tone === 'warn'
                      ? 'bg-amber-500/15 text-amber-700 border-amber-500/30'
                      : 'bg-indigo-500/15 text-indigo-700 border-indigo-500/30';
                  const icon =
                    item.tone === 'good' ? '✓' : item.tone === 'warn' ? '!' : '💡';

                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-3.5 rounded-xl bg-white border border-slate-200"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 ${badgeStyles}`}
                      >
                        {icon}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Insights;
