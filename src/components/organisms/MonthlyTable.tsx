import React, { useMemo, useState } from "react";
import { formatMoney, type MonthlyPoint } from "../../lib/analytics";
import { cn } from "../../lib/utils";

type SortKey = "key" | "revenue" | "units" | "avgPrice" | "mom";
const COLUMNS: Array<{ key: SortKey; label: string; numeric?: boolean }> = [
  { key: "key", label: "Month" },
  { key: "revenue", label: "Revenue", numeric: true },
  { key: "units", label: "Units", numeric: true },
  { key: "avgPrice", label: "Avg. price", numeric: true },
  { key: "mom", label: "vs prev. month", numeric: true },
];

export const MonthlyTable: React.FC<{ series: MonthlyPoint[] }> = ({ series }) => {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "key", dir: -1 });
  const rows = useMemo(
    () => [...series].sort((a, b) => ((a[sort.key] ?? -Infinity) - (b[sort.key] ?? -Infinity)) * sort.dir),
    [series, sort],
  );
  const best = Math.max(...series.map((p) => p.revenue));

  return (
    <div className="max-h-[420px] overflow-auto lg:max-h-[640px]">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} className={cn("whitespace-nowrap px-4 py-2.5 font-medium", c.numeric && "text-right")}
                aria-sort={sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
                <button type="button" className="inline-flex items-center gap-1 hover:text-gray-900"
                  onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (s.dir === 1 ? -1 : 1) : -1 }))}>
                  {c.label}
                  <span className="text-gray-400">{sort.key === c.key ? (sort.dir === 1 ? "↑" : "↓") : ""}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((p) => (
            <tr key={p.key} className="hover:bg-gray-50">
              <td className="whitespace-nowrap px-4 py-2.5 text-gray-900">
                {p.month} {p.year}
                {p.revenue === best && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">Best</span>}
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-900">{formatMoney(p.revenue)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{p.units.toLocaleString("en-US")}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-gray-700">{formatMoney(p.avgPrice)}</td>
              <td className={cn("px-4 py-2.5 text-right tabular-nums",
                p.mom === null ? "text-gray-400" : p.mom >= 0 ? "text-emerald-700" : "text-red-600")}>
                {p.mom === null ? "–" : `${p.mom >= 0 ? "+" : ""}${p.mom.toFixed(1)}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
