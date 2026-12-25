import React, { useMemo } from 'react';
import { Transaction } from '../types/transaction';
import { formatDayLabel, formatNet } from '../utils/format';
import TransactionItem from './TransactionItem';

interface TransactionListProps {
  transactions: Transaction[];
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
}

interface DayGroup {
  dateKey: string;
  label: string;
  net: number;
  items: Transaction[];
}

const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  onEdit,
  onDelete,
}) => {
  const groups = useMemo<DayGroup[]>(() => {
    const map = new Map<string, Transaction[]>();
    transactions.forEach((tx) => {
      const key = tx.date;
      const existing = map.get(key);
      if (existing) {
        existing.push(tx);
      } else {
        map.set(key, [tx]);
      }
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
      .map(([dateKey, items]) => {
        const dayDate = new Date(`${dateKey}T00:00:00`);
        const net = items.reduce(
          (acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount),
          0
        );
        return {
          dateKey,
          label: formatDayLabel(dayDate),
          net,
          items,
        };
      });
  }, [transactions]);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.dateKey}>
          <div className="flex items-center justify-between px-1 mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              {group.label}
            </h3>
            <span
              className={`text-xs font-medium tabular-nums ${
                group.net >= 0 ? 'text-emerald-700/90' : 'text-rose-700/90'
              }`}
            >
              {formatNet(group.net)}
            </span>
          </div>
          <div className="space-y-2">
            {group.items.map((tx) => (
              <TransactionItem
                key={tx.id}
                transaction={tx}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export default TransactionList;
