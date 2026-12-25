import React from 'react';
import { CustomRange, PERIOD_LABELS, PeriodKey } from '../utils/format';
import { Segmented } from './ui';

interface PeriodSelectorProps {
  options: PeriodKey[];
  value: PeriodKey;
  onChange: (next: PeriodKey) => void;
  customRange: CustomRange;
  onCustomRangeChange: (next: CustomRange) => void;
}

const PeriodSelector: React.FC<PeriodSelectorProps> = ({
  options,
  value,
  onChange,
  customRange,
  onCustomRangeChange,
}) => {
  const segmentOptions = options.map((key) => ({
    value: key,
    label: PERIOD_LABELS[key],
  }));

  const invalidRange =
    value === 'custom' &&
    Boolean(customRange.start && customRange.end && customRange.start > customRange.end);

  return (
    <div className="flex flex-col items-start sm:items-end gap-2">
      <div className="overflow-x-auto max-w-full">
        <Segmented options={segmentOptions} value={value} onChange={onChange} size="sm" />
      </div>

      {value === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <label className="text-xs text-slate-600 flex items-center gap-1.5">
            <span>From</span>
            <input
              type="date"
              value={customRange.start}
              onChange={(e) =>
                onCustomRangeChange({ ...customRange, start: e.target.value })
              }
              className="px-2.5 py-1 text-xs bg-slate-100 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>
          <label className="text-xs text-slate-600 flex items-center gap-1.5">
            <span>To</span>
            <input
              type="date"
              value={customRange.end}
              onChange={(e) =>
                onCustomRangeChange({ ...customRange, end: e.target.value })
              }
              className="px-2.5 py-1 text-xs bg-slate-100 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>
          {invalidRange && (
            <span className="text-xs text-rose-700">Start date must be before end date</span>
          )}
        </div>
      )}
    </div>
  );
};

export default PeriodSelector;
