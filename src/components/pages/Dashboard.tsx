import React, { useEffect, useMemo, useState } from "react";
import {
  applyFilters, filtersFromQuery, filtersToQuery, forecast, insights, kpis, monthlySeries,
  quarterly, toCSV, yearOverYear, yearsOf, type Filters, type SalesRow,
} from "../../lib/analytics";
import { Card } from "../atoms/Card";
import { FilterBar } from "../molecules/FilterBar";
import { KpiGrid } from "../organisms/KpiGrid";
import { MonthlyTable } from "../organisms/MonthlyTable";
import { QuarterChart, TrendChart, YoyChart, type TrendType } from "../organisms/charts";
import { cn } from "../../lib/utils";
import { PlanningToolkit } from "../organisms/PlanningToolkit";
import { saveView, shareSummary, targetStatus, type Notes, type SavedView } from "../../lib/planning";

const readJSON = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) || "null") as T) ?? fallback; } catch { return fallback; }
};
const writeJSON = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ }
};

const TREND_TYPES: Array<{ type: TrendType; label: string }> = [
  { type: "area", label: "Area" },
  { type: "line", label: "Line" },
  { type: "bar", label: "Bars" },
  { type: "pie", label: "Share by year" },
];

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export const Dashboard: React.FC<{ rows: SalesRow[] }> = ({ rows }) => {
  const [filters, setFilters] = useState<Filters>(() => filtersFromQuery(window.location.search));
  const [trendType, setTrendType] = useState<TrendType>("area");
  const [showForecast, setShowForecast] = useState(true);
  const [notes, setNotes] = useState<Notes>(() => readJSON("sales-analytics:notes", {}));
  const [views, setViews] = useState<SavedView[]>(() => readJSON("sales-analytics:views", []));
  const [copied, setCopied] = useState(false);
  useEffect(() => writeJSON("sales-analytics:notes", notes), [notes]);
  useEffect(() => writeJSON("sales-analytics:views", views), [views]);

  // Keep filters in the URL so a view can be bookmarked or shared.
  useEffect(() => {
    window.history.replaceState(null, "", `${window.location.pathname}${filtersToQuery(filters)}`);
  }, [filters]);

  const years = useMemo(() => yearsOf(rows), [rows]);
  const filtered = useMemo(() => applyFilters(rows, filters), [rows, filters]);
  const series = useMemo(() => monthlySeries(filtered, rows), [filtered, rows]);
  const summary = useMemo(() => kpis(filtered, rows), [filtered, rows]);
  const trend = useMemo(() => (showForecast ? forecast(series) : null), [series, showForecast]);
  const insightList = useMemo(() => insights(filtered, rows), [filtered, rows]);
  const quarters = useMemo(() => quarterly(filtered), [filtered]);
  const yoy = useMemo(() => yearOverYear(filtered), [filtered]);
  const yoyYears = useMemo(() => yearsOf(filtered), [filtered]);

  const empty = filtered.length === 0;
  const planYear = filters.year ?? years[years.length - 1];

  const copySummary = async () => {
    const text = shareSummary({
      title: `Sales report · ${filters.year ?? "all years"}`, kpi: summary, insights: insightList, notes, rows: filtered,
      target: (() => { try { const t = JSON.parse(localStorage.getItem("sales-analytics:planning") || "{}").target; return t ? targetStatus(rows, planYear, t) : null; } catch { return null; } })(),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked */ }
  };

  const addView = () => {
    const name = window.prompt("Name this view", filters.year ? `${filters.year}` : "All years");
    if (name) setViews((v) => saveView(v, name, filters));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">Sales overview</h1>
          <p className="mt-1 text-sm text-gray-600">
            Monthly revenue and units, {years[0]}–{years[years.length - 1]}. Filters update the whole page and the link.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" disabled={empty}
            onClick={() => download(`sales${filtersToQuery(filters).replace(/[?&=]/g, "-")}.csv`, toCSV(filtered, rows))}
            className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50">
            Export CSV
          </button>
          <button type="button" disabled={empty} onClick={() => void copySummary()}
            className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50">
            {copied ? "Copied!" : "Copy summary"}
          </button>
          <button type="button" onClick={() => window.print()}
            className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50">
            Print report
          </button>
        </div>
      </div>

      <div className="mb-6 rounded-lg border border-gray-200 bg-white p-4 shadow-sm print:hidden">
        <FilterBar years={years} filters={filters} onChange={setFilters} />
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 text-sm">
          <span className="text-gray-500">Saved views:</span>
          {views.map((v) => (
            <span key={v.name} className="inline-flex items-center rounded-full border border-gray-300 bg-white">
              <button type="button" onClick={() => setFilters(v.filters)} className="py-0.5 pl-3 pr-1 text-gray-800 hover:text-blue-700">{v.name}</button>
              <button type="button" aria-label={`Delete view ${v.name}`} onClick={() => setViews((list) => list.filter((x) => x.name !== v.name))}
                className="px-2 text-gray-400 hover:text-red-600">×</button>
            </span>
          ))}
          <button type="button" onClick={addView} className="rounded-full border border-dashed border-gray-300 px-3 py-0.5 text-gray-600 hover:border-blue-500 hover:text-blue-700">
            + Save current view
          </button>
        </div>
      </div>

      {empty ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
          <p className="font-medium text-gray-900">No months match these filters.</p>
          <p className="mt-1 text-sm text-gray-500">Lower the minimum revenue or widen the month range.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <KpiGrid kpis={summary} />

          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Revenue trend</h2>
                {trend && trendType !== "bar" && trendType !== "pie" && (
                  <p className="text-xs text-gray-500">
                    {trend.method === "seasonal"
                      ? `Dashed: next 3 months, same months last year adjusted by trailing 12-month growth (${trend.rate >= 0 ? "+" : ""}${trend.rate.toFixed(1)}%)`
                      : `Dashed: next 3 months on the linear trend (${trend.rate >= 0 ? "+" : ""}${Math.round(trend.rate).toLocaleString("en-US")} $/month, R² ${trend.r2?.toFixed(2)})`}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 print:hidden">
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input type="checkbox" checked={showForecast} onChange={(e) => setShowForecast(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-blue-600" />
                  Forecast
                </label>
                <div className="inline-flex rounded-md border border-gray-300 p-0.5">
                  {TREND_TYPES.map(({ type, label }) => (
                    <button key={type} type="button" onClick={() => setTrendType(type)} aria-pressed={trendType === type}
                      className={cn("rounded px-2.5 py-1 text-sm", trendType === type ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100")}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <TrendChart series={series} type={trendType} forecast={trend} />
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Insights" className="lg:col-span-1">
              <ul className="space-y-3">
                {insightList.map((n) => (
                  <li key={n.text} className="flex gap-3 text-sm text-gray-700">
                    <span className={cn("mt-1.5 h-2 w-2 flex-none rounded-full",
                      n.tone === "good" ? "bg-emerald-500" : n.tone === "bad" ? "bg-red-500" : "bg-blue-500")} />
                    {n.text}
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Year over year" className="lg:col-span-2">
              <YoyChart data={yoy} years={yoyYears} />
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Quarterly revenue">
              <QuarterChart rows={quarters} />
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-gray-500">
                    <tr><th className="py-2">Quarter</th><th className="py-2 text-right">Revenue</th><th className="py-2 text-right">Share of year</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {quarters.map((q) => (
                      <tr key={`${q.year}-${q.quarter}`}>
                        <td className="py-2 text-gray-900">{q.quarter} {q.year}</td>
                        <td className="py-2 text-right tabular-nums">{q.revenue.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}</td>
                        <td className="py-2 text-right tabular-nums text-gray-600">{q.share.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card title="Monthly detail" className="[&>div:last-child]:p-0">
              <MonthlyTable series={series} />
            </Card>
          </div>

          <PlanningToolkit rows={rows} filtered={filtered} series={series} summary={summary} year={planYear} notes={notes} onNotes={setNotes} />
        </div>
      )}
    </div>
  );
};
