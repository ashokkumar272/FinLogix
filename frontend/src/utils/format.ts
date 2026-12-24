// Shared formatting, category metadata, date helpers, and validation utilities.

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatCurrency = (value: number | null | undefined): string =>
  currencyFormatter.format(Number.isFinite(value as number) ? (value as number) : 0);

export const formatCompactCurrency = (value: number): string =>
  Math.abs(value) < 10000 ? formatCurrency(value) : compactCurrencyFormatter.format(value);

/** +$12.00 for income, -$12.00 for expense */
export const formatSignedAmount = (amount: number, type: 'income' | 'expense'): string =>
  `${type === 'income' ? '+' : '−'}${formatCurrency(Math.abs(amount))}`;

/** Signed net value, e.g. +$1,200.00 / -$40.00 */
export const formatNet = (value: number): string =>
  `${value >= 0 ? '+' : '−'}${formatCurrency(Math.abs(value))}`;

export const formatPercent = (value: number, digits = 1): string =>
  `${value > 0 ? '+' : ''}${value.toFixed(digits)}%`;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface CategoryMeta {
  label: string;
  icon: string;
  color: string;
}

export const INCOME_CATEGORIES = [
  'salary',
  'freelance',
  'business',
  'investment',
  'other_income',
] as const;

export const EXPENSE_CATEGORIES = [
  'food',
  'transportation',
  'housing',
  'utilities',
  'healthcare',
  'entertainment',
  'shopping',
  'education',
  'travel',
  'other_expense',
] as const;

const CATEGORY_META: Record<string, CategoryMeta> = {
  salary: { label: 'Salary', icon: '💼', color: '#10b981' },
  freelance: { label: 'Freelance', icon: '🧑‍💻', color: '#14b8a6' },
  business: { label: 'Business', icon: '🏢', color: '#22c55e' },
  investment: { label: 'Investment', icon: '📈', color: '#84cc16' },
  other_income: { label: 'Other Income', icon: '💰', color: '#06b6d4' },
  food: { label: 'Food & Dining', icon: '🍔', color: '#f97316' },
  transportation: { label: 'Transport', icon: '🚗', color: '#3b82f6' },
  housing: { label: 'Housing', icon: '🏠', color: '#8b5cf6' },
  utilities: { label: 'Utilities', icon: '💡', color: '#eab308' },
  healthcare: { label: 'Healthcare', icon: '🩺', color: '#ef4444' },
  entertainment: { label: 'Entertainment', icon: '🎬', color: '#ec4899' },
  shopping: { label: 'Shopping', icon: '🛍️', color: '#f43f5e' },
  education: { label: 'Education', icon: '🎓', color: '#6366f1' },
  travel: { label: 'Travel', icon: '✈️', color: '#0ea5e9' },
  other_expense: { label: 'Other Expense', icon: '🧾', color: '#94a3b8' },
};

export const getCategoryMeta = (category?: string | null): CategoryMeta => {
  if (!category) return { label: 'Uncategorized', icon: '❔', color: '#94a3b8' };
  return (
    CATEGORY_META[category] || {
      label: category.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
      icon: '🧾',
      color: '#94a3b8',
    }
  );
};

export const getCategoriesForType = (type: 'income' | 'expense'): readonly string[] =>
  type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, '0');

/** yyyy-mm-dd in the user's local time zone (suitable for <input type="date">). */
export const toDateInputValue = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** HH:MM in the user's local time zone (suitable for <input type="time">). */
export const toTimeInputValue = (date: Date): string =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Backend timestamps are naive UTC ISO strings; parse them as UTC when timezone is omitted. */
export const parseServerDate = (value: string): Date => {
  if (!value) return new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  const hasZone = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value);
  const d = new Date(hasZone ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const formatDayLabel = (date: Date): string => {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}),
  });
};

export const formatShortDate = (date: Date): string =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export const formatTime = (date: Date): string =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const getGreeting = (): string => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

// ---------------------------------------------------------------------------
// Reporting periods
// ---------------------------------------------------------------------------

export type PeriodKey = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface CustomRange {
  start: string;
  end: string;
}

export interface DateRangeParams {
  start_date?: string;
  end_date?: string;
}

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  quarter: 'This Quarter',
  year: 'This Year',
  custom: 'Custom',
};

export const getPeriodRange = (
  period: PeriodKey,
  custom?: CustomRange
): DateRangeParams | null => {
  const now = new Date();
  const end = toDateInputValue(now);
  switch (period) {
    case 'today':
      return { start_date: end, end_date: end };
    case 'week': {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      return { start_date: toDateInputValue(start), end_date: end };
    }
    case 'month':
      return {
        start_date: toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)),
        end_date: end,
      };
    case 'quarter':
      return {
        start_date: toDateInputValue(
          new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1)
        ),
        end_date: end,
      };
    case 'year':
      return {
        start_date: toDateInputValue(new Date(now.getFullYear(), 0, 1)),
        end_date: end,
      };
    case 'custom':
      if (custom?.start && custom?.end && custom.start <= custom.end) {
        return { start_date: custom.start, end_date: custom.end };
      }
      return null;
    default:
      return null;
  }
};

export const describePeriod = (period: PeriodKey, custom?: CustomRange): string => {
  if (period === 'custom' && custom?.start && custom?.end) {
    const s = new Date(`${custom.start}T00:00:00`);
    const e = new Date(`${custom.end}T00:00:00`);
    return `${formatShortDate(s)} – ${formatShortDate(e)}`;
  }
  return PERIOD_LABELS[period];
};

// ---------------------------------------------------------------------------
// Password rules (mirror backend validate_password)
// ---------------------------------------------------------------------------

export const PASSWORD_RULES: { label: string; test: (pw: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { label: 'One uppercase letter (A–Z)', test: (pw) => /[A-Z]/.test(pw) },
  { label: 'One lowercase letter (a–z)', test: (pw) => /[a-z]/.test(pw) },
  { label: 'One number (0–9)', test: (pw) => /\d/.test(pw) },
];

export const firstFailedPasswordRule = (pw: string): string | null => {
  const failed = PASSWORD_RULES.find((rule) => !rule.test(pw));
  return failed ? `Password must include: ${failed.label.toLowerCase()}` : null;
};

export const getInitials = (name?: string | null): string => {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return (
    ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() ||
    'U'
  );
};
