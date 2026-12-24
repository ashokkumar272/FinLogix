import React from 'react';
import { TransactionFilter } from '../types/transaction';
import { Segmented } from './ui';

interface TabsProps {
  activeTab: TransactionFilter;
  onTabChange: (tab: TransactionFilter) => void;
  counts?: { all: number; income: number; expense: number };
}

const TransactionTabs: React.FC<TabsProps> = ({ activeTab, onTabChange, counts }) => {
  return (
    <Segmented<TransactionFilter>
      value={activeTab}
      onChange={onTabChange}
      options={[
        { value: 'all', label: 'All', count: counts?.all },
        { value: 'income', label: 'Income', count: counts?.income },
        { value: 'expense', label: 'Expenses', count: counts?.expense },
      ]}
    />
  );
};

export default TransactionTabs;
