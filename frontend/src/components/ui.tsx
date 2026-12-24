import React from 'react';

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export const buttonClass = (
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra = ''
): string => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-950/50 border border-indigo-500/40',
    secondary:
      'bg-gray-800 hover:bg-gray-700 text-gray-100 border border-gray-700',
    outline:
      'bg-transparent hover:bg-gray-800/70 text-gray-200 border border-gray-700',
    ghost: 'bg-transparent hover:bg-gray-800/70 text-gray-300 hover:text-white',
    danger:
      'bg-rose-600/15 hover:bg-rose-600/25 text-rose-300 border border-rose-500/30',
  };

  const sizes: Record<ButtonSize, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm',
  };

  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
};

// ---------------------------------------------------------------------------
// Card & Headers
// ---------------------------------------------------------------------------

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ children, className = '', id }) => (
  <div
    id={id}
    className={`bg-gray-900/90 border border-gray-800 rounded-2xl shadow-sm ${className}`}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, action, className = '' }) => (
  <div className={`flex items-start justify-between gap-4 mb-5 ${className}`}>
    <div>
      <h2 className="text-base font-semibold text-gray-100">{title}</h2>
      {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
    </div>
    {action && <div className="flex-shrink-0">{action}</div>}
  </div>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">{title}</h1>
      {subtitle && <p className="text-sm text-gray-400 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

// ---------------------------------------------------------------------------
// StatCard
// ---------------------------------------------------------------------------

export type StatTone = 'neutral' | 'income' | 'expense' | 'brand';

export const StatCard: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: StatTone;
  icon?: React.ReactNode;
  loading?: boolean;
}> = ({ label, value, hint, tone = 'neutral', icon, loading }) => {
  const valueColor: Record<StatTone, string> = {
    neutral: 'text-white',
    income: 'text-emerald-400',
    expense: 'text-rose-400',
    brand: 'text-indigo-400',
  };

  const iconBg: Record<StatTone, string> = {
    neutral: 'bg-gray-800 text-gray-300 border-gray-700',
    income: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    expense: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    brand: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  };

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-gray-400">{label}</p>
          {loading ? (
            <div className="h-8 w-32 bg-gray-800 rounded-lg animate-pulse mt-2" />
          ) : (
            <p className={`text-2xl sm:text-3xl font-bold tracking-tight mt-1.5 truncate ${valueColor[tone]}`}>
              {value}
            </p>
          )}
          {hint && <p className="text-xs text-gray-400 mt-1.5">{hint}</p>}
        </div>
        {icon && (
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center flex-shrink-0 ${iconBg[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Segmented Control
// ---------------------------------------------------------------------------

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl bg-gray-900 border border-gray-800 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`${fullWidth ? 'flex-1' : ''} ${
              size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm'
            } font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
              active
                ? 'bg-gray-800 text-white shadow-sm border border-gray-700/80'
                : 'text-gray-400 hover:text-gray-200 border border-transparent'
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                  active ? 'bg-indigo-500/20 text-indigo-300' : 'bg-gray-800 text-gray-400'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Alert
// ---------------------------------------------------------------------------

export const Alert: React.FC<{
  variant?: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
}> = ({ variant = 'error', message, onDismiss, action, className = '' }) => {
  const styles = {
    error: 'bg-rose-950/60 border-rose-500/30 text-rose-200',
    success: 'bg-emerald-950/60 border-emerald-500/30 text-emerald-200',
    info: 'bg-indigo-950/60 border-indigo-500/30 text-indigo-200',
  };

  return (
    <div
      role="alert"
      className={`border rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3 ${styles[variant]} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {variant === 'success' ? (
          <svg className="w-4 h-4 text-emerald-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : variant === 'info' ? (
          <svg className="w-4 h-4 text-indigo-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-rose-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )}
        <span className="leading-snug">{message}</span>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="text-xs opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded"
            aria-label="Dismiss"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// EmptyState & Loaders
// ---------------------------------------------------------------------------

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="text-center py-10 px-4">
    {icon && (
      <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-gray-800/80 border border-gray-700/70 flex items-center justify-center text-gray-400">
        {icon}
      </div>
    )}
    <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
    {description && <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">{description}</p>}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-6 w-full' }) => (
  <div className={`bg-gray-800/90 rounded-xl animate-pulse ${className}`} />
);

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <div className="w-9 h-9 rounded-full border-2 border-gray-800 border-t-indigo-500 animate-spin" />
      <p className="text-xs font-medium text-gray-400">{label}</p>
    </div>
  </div>
);
