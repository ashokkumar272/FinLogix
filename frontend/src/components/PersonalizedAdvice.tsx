import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { aiService } from '../services/api';
import { formatCurrency } from '../utils/format';
import { Alert, Card, buttonClass } from './ui';

interface PersonalizedAdviceProps {
  monthlyBudgetGoal?: number;
}

interface AdviceResponse {
  ai_source: 'gemini' | 'fallback' | 'unconfigured';
  ai_model: string | null;
  advice: string[];
  data_summary: {
    monthly_income: number;
    monthly_budget_goal: number;
    total_categories: number;
    transactions_analyzed: number;
  };
  generated_at: string;
}

const DEFAULT_BUDGET_GOAL = 2000;

const PersonalizedAdvice: React.FC<PersonalizedAdviceProps> = ({ monthlyBudgetGoal }) => {
  const [advice, setAdvice] = useState<AdviceResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCustomGoal = Boolean(monthlyBudgetGoal && monthlyBudgetGoal > 0);
  const effectiveGoal = hasCustomGoal ? (monthlyBudgetGoal as number) : DEFAULT_BUDGET_GOAL;

  const fetchAdvice = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await aiService.getPersonalizedAdvice(effectiveGoal);
      if (response.ai_source === 'unconfigured') {
        setAdvice(null);
        setError('Gemini is not configured. Set GEMINI_API_KEY on the backend and restart it.');
        return;
      }
      setAdvice(response);
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          'Unable to generate AI budget advice right now. Check your API configuration and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center flex-shrink-0 text-lg">
            ✨
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">AI Budget Coach</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              {hasCustomGoal ? (
                <>
                  Tailored to your recent transactions · Monthly goal{' '}
                  <span className="text-gray-200 font-medium">
                    {formatCurrency(effectiveGoal)}
                  </span>
                </>
              ) : (
                <>
                  Using default {formatCurrency(DEFAULT_BUDGET_GOAL)} goal ·{' '}
                  <Link
                    to="/profile#budget"
                    className="text-indigo-400 hover:text-indigo-300 font-medium"
                  >
                    Set your goal
                  </Link>
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchAdvice}
          disabled={loading}
          className={buttonClass(advice ? 'secondary' : 'primary', 'sm', 'self-start sm:self-auto')}
        >
          {loading ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
              Analyzing...
            </>
          ) : advice ? (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh advice
            </>
          ) : (
            'Generate advice'
          )}
        </button>
      </div>

      {/* Body */}
      <div className="mt-5">
        {error && (
          <Alert
            variant="error"
            message={error}
            onDismiss={() => setError(null)}
            action={
              <button
                type="button"
                onClick={fetchAdvice}
                className="text-xs font-semibold text-rose-200 hover:text-white underline"
              >
                Retry
              </button>
            }
          />
        )}

        {loading && !advice && (
          <div className="space-y-2.5 pt-1">
            <div className="h-12 bg-gray-800/70 rounded-xl animate-pulse" />
            <div className="h-12 bg-gray-800/70 rounded-xl animate-pulse" />
            <div className="h-12 bg-gray-800/70 rounded-xl animate-pulse" />
          </div>
        )}

        {!loading && !error && !advice && (
          <div className="rounded-xl bg-gray-950/60 border border-gray-800/80 px-4 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-gray-400">
              Get actionable, Gemini-powered tips on where to trim spending and stay within your
              monthly target.
            </p>
          </div>
        )}

        {advice && (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            <p role="status" className="mb-3 text-xs text-gray-300">
              {advice.ai_source === 'gemini'
                ? `Generated by Gemini · ${advice.ai_model}`
                : 'Gemini is unavailable. Showing local tips. Refresh advice to try Gemini again.'}
            </p>
            {advice.data_summary && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-gray-400 mb-3 pb-3 border-b border-gray-800">
                <span>
                  Analyzed:{' '}
                  <strong className="text-gray-200 font-medium">
                    {advice.data_summary.transactions_analyzed} transactions
                  </strong>
                </span>
                <span>
                  Categories:{' '}
                  <strong className="text-gray-200 font-medium">
                    {advice.data_summary.total_categories}
                  </strong>
                </span>
                <span>
                  Monthly income:{' '}
                  <strong className="text-emerald-400 font-medium">
                    {formatCurrency(advice.data_summary.monthly_income)}
                  </strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {advice.advice.map((tip, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-950/70 border border-gray-800"
                >
                  <span className="w-6 h-6 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-xs font-semibold flex items-center justify-center flex-shrink-0 mt-0.5">
                    {index + 1}
                  </span>
                  <p className="text-xs sm:text-sm text-gray-200 leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>

            <p className="mt-3 text-[11px] text-gray-500">
              Updated {new Date(advice.generated_at).toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
};

export default PersonalizedAdvice;
