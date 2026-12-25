import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { BackendTransaction, transactionService } from '../services/transactionService';
import { EXPENSE_CATEGORIES, formatCurrency as money, formatNet, getCategoryMeta } from '../utils/format';
import { Card, buttonClass } from './ui';

interface Period {
  start: string;
  end: string;
  total: number;
  categories: Record<string, number>;
  transactions: BackendTransaction[];
}
interface Review {
  current: Period;
  prior: Period;
  delta: number;
  percent: number | null;
  leader: string | null;
  changes: Record<string, number>;
  eligible: boolean;
  completed: boolean;
  focus: string | null;
  previousFocus: string | null;
}

const path = '/dashboard/weekly';
const label = (key: string) => getCategoryMeta(key).label;
const date = (iso: string, year = false) => new Date(iso.slice(0, 10) + 'T00:00:00Z')
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
const range = (p: Period) => date(p.start, p.start.slice(0, 4) !== p.end.slice(0, 4)) + ' – ' + date(p.end, true);
const selectStyle = 'max-w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-950';
const options = EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{label(c)}</option>);
const track = (name: string, week: string) => {
  // Telemetry must never redirect the user or delay the interaction.
  void api.post(path + '/events', { name, week }, { validateStatus: () => true }).catch(() => {});
};

export default function WeeklyReview({ refreshDashboard }: { refreshDashboard: () => void }) {
  const [review, setReview] = useState<Review>();
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [focus, setFocus] = useState('');
  const [all, setAll] = useState(false);
  const [category, setCategory] = useState('');
  const [prior, setPrior] = useState(false);
  const [sort, setSort] = useState('date');
  const [edit, setEdit] = useState<{ id: number; category: string }>();
  const nextFocus = useRef('');
  const opener = useRef('');

  // Restore focus only after a user action replaces a control, never on first load.
  useLayoutEffect(() => {
    if (!nextFocus.current || busy) return;
    const target = document.getElementById(nextFocus.current)
      || document.querySelector<HTMLElement>('#weekly-review button');
    nextFocus.current = '';
    target?.focus();
    target?.scrollIntoView?.({ block: 'nearest' });
  });

  useEffect(() => {
    let active = true;
    setError('');
    api.get<Review>(path).then(({ data }) => {
      if (!active) return;
      setReview(data);
      setFocus(data.focus || '');
      setClosed(data.completed);
      track('weekly_review_opened', data.current.start);
    }).catch(() => {
      if (active) setError('Could not load the weekly review.');
    });
    return () => { active = false; };
  }, [retry]);

  if (!review) return <Card className="p-5">
    {error ? <div role="alert">{error} <button className={buttonClass('secondary')} onClick={() => setRetry(retry + 1)}>Retry</button></div>
      : <span role="status">Loading weekly review…</span>}
  </Card>;

  const { current, prior: previous, changes, leader, delta, percent, previousFocus } = review;
  const week = current.start;
  const keys = Object.keys(changes).sort((a, b) => Math.abs(changes[b]) - Math.abs(changes[a]));
  const period = prior ? previous : current;
  const rows = period.transactions.filter(t => t.category === category)
    .sort((a, b) => sort === 'amount' ? b.amount - a.amount : b.created_at.localeCompare(a.created_at));

  function inspect(key: string, source: string) {
    opener.current = source;
    nextFocus.current = 'review-back';
    setCategory(key);
    setPrior(!(key in current.categories));
    setEdit(undefined);
    setError('');
    track('category_drilldown_opened', week);
  }

  async function saveCategory() {
    if (!edit || busy) return;
    setBusy(true);
    setError('');
    try {
      await transactionService.changeCategory(edit.id, edit.category, week);
      nextFocus.current = 'review-edit-' + edit.id;
      refreshDashboard();
      setEdit(undefined);
      try {
        const { data } = await api.get<Review>(path);
        if (data.current.start !== week) throw new Error();
        setReview(data);
        setCategory(edit.category);
      } catch {
        setReview(undefined);
        setError('Category saved. Reload the weekly totals.');
      }
    } catch {
      nextFocus.current = 'review-save';
      setError('Could not confirm the category change. Retry Save category.');
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api.put(path, { week, focus: focus || null });
      nextFocus.current = 'review-reopen';
      setReview(old => old && { ...old, completed: true, focus: focus || null });
      setClosed(true);
      setCategory('');
      setAll(false);
    } catch {
      nextFocus.current = 'review-finish';
      setError('Could not confirm your review. Try again or reload for the latest week.');
    } finally {
      setBusy(false);
    }
  }

  return <Card className="p-4 sm:p-6 text-sm space-y-5" id="weekly-review">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold text-slate-950">Weekly spending review</h2>
      <span className="text-slate-600 text-xs">Completed weeks · UTC · Independent of filters</span>
    </div>
    <div className="grid gap-5 lg:grid-cols-2 lg:items-center">
      <div className="grid gap-4 sm:grid-cols-2">
        {[current, previous].map((p, i) => <div key={p.start}>
          <p className="text-slate-600">{i ? 'Week before' : 'Last week'} · {range(p)}</p>
          <p className="text-2xl font-semibold tabular-nums mt-1">{money(p.total)}</p>
          <div className="h-1.5 mt-3 rounded-full bg-slate-100">
            <div className={'h-full rounded-full ' + (i ? 'bg-slate-500' : 'bg-indigo-400')}
              style={{ width: (100 * p.total / (Math.max(current.total, previous.total) || 1)) + '%' }} />
          </div>
        </div>)}
      </div>
      <div className="space-y-1">
        <p className="font-semibold text-base">
          {!keys.length ? 'No expenses recorded in either week'
            : delta ? <>Recorded spending {delta > 0 ? 'increased' : 'decreased'} by {money(Math.abs(delta))}
              {percent !== null && ' (' + Math.abs(percent).toFixed(1) + '%)'}</>
            : 'Recorded spending stayed level ($0.00 change' + (percent !== null ? ', 0%' : '') + ')'}
        </p>
        {leader ? <p>{label(leader)} had the largest {delta > 0 ? 'increase' : 'decrease'} ({formatNet(changes[leader])}).</p>
          : keys.length > 0 && <p>{keys.some(k => changes[k]) ? 'Category increases and decreases offset each other.' : 'Category totals also stayed level.'}</p>}
        {!review.eligible && <p className="text-amber-700">
          {keys.length > 0 && (current.transactions.length ? 'No expenses recorded the week before. ' : 'No expenses recorded last week. ')}
          Missing entries can look like zero spending. <Link className="underline" to="/transactions">Check history</Link>
        </p>}
        <p className="text-xs text-slate-600">Only recorded expenses are included. Coverage may be incomplete.</p>
      </div>
    </div>
    {previousFocus && <p>Previous focus · {label(previousFocus)} · {formatNet(changes[previousFocus] || 0)} change in recorded expenses</p>}
    {closed ? <div className="flex flex-wrap items-center gap-3">
      <span role="status" className="text-emerald-700">Review complete · {focus ? 'Focus for next week — ' + label(focus) : 'No focus selected'}</span>
      <button id="review-reopen" className={buttonClass('secondary')} onClick={() => {
        nextFocus.current = 'weekly-focus';
        setClosed(false);
      }}>Reopen review</button>
    </div> : <fieldset disabled={busy} className="min-w-0 space-y-4">
      {!category && keys.length > 0 && <div className="flex flex-wrap gap-2">
        {leader && <button id="review-leader" className={buttonClass()} onClick={() => inspect(leader, 'review-leader')}>View {label(leader)} transactions</button>}
        <button className={buttonClass(leader ? 'secondary' : 'primary')} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Hide categories' : 'Review all categories'}
        </button>
      </div>}
      {all && !category && <div className="space-y-1">
        {keys.map(k => <button key={k} id={'review-row-' + k} onClick={() => inspect(k, 'review-row-' + k)}
          className="w-full flex flex-wrap justify-between gap-2 p-3 rounded-xl bg-slate-100 hover:bg-slate-200">
          <span>{label(k)}</span>
          <span className="tabular-nums">{money(previous.categories[k] || 0)} → {money(current.categories[k] || 0)} · {formatNet(changes[k])} ›</span>
        </button>)}
      </div>}
      {category && <div className="space-y-3">
        <button id="review-back" className={buttonClass('secondary')} onClick={() => {
          nextFocus.current = opener.current;
          setCategory(''); setEdit(undefined); setError('');
        }}>← Back to review</button>
        <h3 className="font-semibold text-base" aria-live="polite">{label(category)} transactions</h3>
        <div className="flex flex-wrap gap-2">
          {[current, previous].map((p, i) => <button key={p.start} aria-pressed={prior === !!i}
            className={buttonClass(prior === !!i ? 'primary' : 'secondary')}
            onClick={() => { setPrior(!!i); setEdit(undefined); setError(''); }}>
            {range(p)} · {money(p.categories[category] || 0)}
          </button>)}
          <select aria-label="Sort transactions" className={selectStyle} value={sort} onChange={e => setSort(e.target.value)}>
            <option value="date">Newest first</option><option value="amount">Largest first</option>
          </select>
        </div>
        {!rows.length && <p>No entries here. Select the other week to compare.</p>}
        {rows.map(t => <div key={t.id} className="border-t border-slate-200 pt-3 grid grid-cols-[1fr_auto] gap-2 sm:flex sm:flex-wrap sm:gap-3 items-center">
          <div className="contents sm:block sm:flex-1 sm:min-w-[8rem]">
            <span className="min-w-0 break-words">{t.note || 'No description'}</span>
            <p className="row-start-2 text-slate-600 text-xs sm:text-sm">{date(t.created_at, true)} · {label(t.category)}</p>
          </div>
          <strong className="text-right">{money(t.amount)}</strong>
          {edit?.id === t.id ? <div className="col-span-2 flex flex-wrap gap-2">
            <select id="review-new-category" aria-label="New category" className={selectStyle} value={edit.category}
              onChange={e => setEdit({ id: t.id, category: e.target.value })}>{options}</select>
            <button id="review-save" disabled={edit.category === t.category} className={buttonClass()} onClick={saveCategory}>Save category</button>
            <button className={buttonClass('ghost')} onClick={() => {
              nextFocus.current = 'review-edit-' + t.id;
              setEdit(undefined); setError('');
            }}>Cancel</button>
          </div> : <button id={'review-edit-' + t.id} className={buttonClass('outline', 'sm', 'min-h-9')}
            onClick={() => {
              nextFocus.current = 'review-new-category';
              setEdit({ id: t.id, category });
            }}>Edit category</button>}
        </div>)}
      </div>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      <div className="flex flex-wrap gap-3 items-center pt-4 border-t border-slate-200">
        <label htmlFor="weekly-focus">Focus for next week</label>
        <select id="weekly-focus" className={selectStyle} value={focus} onChange={e => setFocus(e.target.value)}>
          <option value="">No focus</option>{options}
        </select>
        <button id="review-finish" disabled={!!edit} className={buttonClass('secondary')} onClick={finish}>
          {busy ? 'Saving…' : focus ? 'Save focus and finish' : 'Finish without a focus'}
        </button>
      </div>
    </fieldset>}
  </Card>;
}
