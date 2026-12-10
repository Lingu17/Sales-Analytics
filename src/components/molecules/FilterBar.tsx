import React from "react";
import { DEFAULT_FILTERS, MONTHS, type Filters } from "../../lib/analytics";
import { cn } from "../../lib/utils";

interface FilterBarProps {
  years: number[];
  filters: Filters;
  onChange: (next: Filters) => void;
}

const selectClass =
  "h-9 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20";

export const FilterBar: React.FC<FilterBarProps> = ({ years, filters, onChange }) => {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const isDefault = JSON.stringify(filters) === JSON.stringify(DEFAULT_FILTERS);

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div>
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-500">Year</span>
        <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5" role="group" aria-label="Year">
          {[null, ...years].map((y) => (
            <button
              key={y ?? "all"}
              type="button"
              onClick={() => set({ year: y })}
              aria-pressed={filters.year === y}
              className={cn(
                "rounded px-3 py-1.5 text-sm font-medium transition-colors",
                filters.year === y ? "bg-blue-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-100",
              )}
            >
              {y ?? "All"}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-500">Months</span>
        <div className="flex items-center gap-2">
          <select aria-label="From month" className={selectClass} value={filters.fromMonth} onChange={(e) => set({ fromMonth: Number(e.target.value) })}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m.slice(0, 3)}</option>)}
          </select>
          <span className="text-sm text-gray-400">to</span>
          <select aria-label="To month" className={selectClass} value={filters.toMonth} onChange={(e) => set({ toMonth: Number(e.target.value) })}>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m.slice(0, 3)}</option>)}
          </select>
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-500">Min. monthly revenue ($)</span>
        <input
          type="number"
          min={0}
          step={5000}
          inputMode="numeric"
          value={filters.minRevenue || ""}
          placeholder="0"
          onChange={(e) => set({ minRevenue: Math.max(0, Number(e.target.value) || 0) })}
          className={cn(selectClass, "w-40 px-3")}
        />
      </label>

      <button
        type="button"
        onClick={() => onChange(DEFAULT_FILTERS)}
        disabled={isDefault}
        className="h-9 rounded-md px-3 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-default disabled:text-gray-400 disabled:hover:bg-transparent"
      >
        Reset
      </button>
    </div>
  );
};
