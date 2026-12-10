import React from "react";
import { formatMoney, type Kpis } from "../../lib/analytics";
import { cn } from "../../lib/utils";

const Delta: React.FC<{ value: number | null; label: string }> = ({ value, label }) => {
  if (value === null) return <span className="text-xs text-gray-400">No earlier data for {label}</span>;
  const up = value >= 0;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", up ? "text-emerald-700" : "text-red-600")}>
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)}% <span className="font-normal text-gray-500">{label}</span>
    </span>
  );
};

const Tile: React.FC<{ label: string; value: string; children?: React.ReactNode }> = ({ label, value, children }) => (
  <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{value}</p>
    <div className="mt-1 min-h-[1rem]">{children}</div>
  </div>
);

export const KpiGrid: React.FC<{ kpis: Kpis }> = ({ kpis: k }) => (
  <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
    <Tile label="Revenue" value={formatMoney(k.revenue)}>
      <Delta value={k.yoy} label="vs last year" />
    </Tile>
    <Tile label="Units sold" value={new Intl.NumberFormat("en-US").format(k.units)} />
    <Tile label="Avg. monthly revenue" value={formatMoney(k.avgMonthlyRevenue)} />
    <Tile label="Avg. price per unit" value={formatMoney(k.avgPrice)} />
    <Tile label="Latest month" value={k.mom === null ? "–" : `${k.mom >= 0 ? "+" : ""}${k.mom.toFixed(1)}%`}>
      <span className="text-xs text-gray-500">change vs previous month</span>
    </Tile>
    <Tile label="Months in view" value={String(k.months)} />
  </div>
);
