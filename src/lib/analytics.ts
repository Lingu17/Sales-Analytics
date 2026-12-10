/** Pure sales analytics: no React, no Convex. Tested in tests/analytics.test.ts. */

export interface SalesRow {
  _id?: string;
  year: number;
  month: string;
  revenue: number;
  units: number;
  product?: string;
  region?: string;
}

export interface Filters {
  year: number | null;
  minRevenue: number;
  fromMonth: number; // 0-11
  toMonth: number; // 0-11
}

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const DEFAULT_FILTERS: Filters = { year: null, minRevenue: 0, fromMonth: 0, toMonth: 11 };

export const monthIndex = (month: string) => MONTHS.indexOf(month);
export const shortLabel = (row: SalesRow) => `${row.month.slice(0, 3)} ${row.year}`;
export const periodKey = (row: SalesRow) => row.year * 12 + monthIndex(row.month);

export function sortChronological<T extends SalesRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => periodKey(a) - periodKey(b));
}

export function yearsOf(rows: SalesRow[]): number[] {
  return [...new Set(rows.map((r) => r.year))].sort((a, b) => a - b);
}

export function applyFilters<T extends SalesRow>(rows: T[], f: Filters): T[] {
  const lo = Math.min(f.fromMonth, f.toMonth);
  const hi = Math.max(f.fromMonth, f.toMonth);
  return sortChronological(
    rows.filter((r) => {
      const m = monthIndex(r.month);
      return (f.year === null || r.year === f.year) && r.revenue >= (f.minRevenue || 0) && m >= lo && m <= hi;
    }),
  );
}

export const pctChange = (current: number, previous: number): number | null =>
  previous ? ((current - previous) / previous) * 100 : null;

export interface Kpis {
  revenue: number;
  units: number;
  months: number;
  avgMonthlyRevenue: number;
  avgPrice: number;
  /** Revenue change vs the same months of the previous year, when that year is in the data. */
  yoy: number | null;
  /** Last month vs the month before it. */
  mom: number | null;
}

export function kpis(rows: SalesRow[], all: SalesRow[] = rows): Kpis {
  const sorted = sortChronological(rows);
  const revenue = sum(sorted.map((r) => r.revenue));
  const units = sum(sorted.map((r) => r.units));
  const months = sorted.length;

  // YoY: compare each filtered row with the same month one year earlier (from the full data).
  const byPeriod = new Map(all.map((r) => [periodKey(r), r]));
  const pairs = sorted.map((r) => [r, byPeriod.get(periodKey(r) - 12)] as const).filter(([, prev]) => prev);
  const yoy = pairs.length
    ? pctChange(sum(pairs.map(([r]) => r.revenue)), sum(pairs.map(([, p]) => p!.revenue)))
    : null;

  const last = sorted[months - 1];
  const prev = last && byPeriod.get(periodKey(last) - 1);
  const mom = last && prev ? pctChange(last.revenue, prev.revenue) : null;

  return {
    revenue,
    units,
    months,
    avgMonthlyRevenue: months ? revenue / months : 0,
    avgPrice: units ? revenue / units : 0,
    yoy,
    mom,
  };
}

export interface MonthlyPoint {
  key: number;
  label: string;
  year: number;
  month: string;
  revenue: number;
  units: number;
  avgPrice: number;
  mom: number | null;
}

/** Chronological monthly series with month-over-month change (previous month taken from the full data). */
export function monthlySeries(rows: SalesRow[], all: SalesRow[] = rows): MonthlyPoint[] {
  const byPeriod = new Map(all.map((r) => [periodKey(r), r]));
  return sortChronological(rows).map((r) => {
    const prev = byPeriod.get(periodKey(r) - 1);
    return {
      key: periodKey(r),
      label: shortLabel(r),
      year: r.year,
      month: r.month,
      revenue: r.revenue,
      units: r.units,
      avgPrice: r.units ? r.revenue / r.units : 0,
      mom: prev ? pctChange(r.revenue, prev.revenue) : null,
    };
  });
}

/** One row per month, one column per year: [{ month: 'Jan', 2022: 85000, 2023: 98000, ... }] */
export function yearOverYear(rows: SalesRow[]): Array<Record<string, number | string>> {
  const years = yearsOf(rows);
  return MONTHS.map((m) => {
    const entry: Record<string, number | string> = { month: m.slice(0, 3) };
    for (const y of years) {
      const row = rows.find((r) => r.year === y && r.month === m);
      if (row) entry[String(y)] = row.revenue;
    }
    return entry;
  }).filter((e) => Object.keys(e).length > 1);
}

export interface QuarterRow {
  year: number;
  quarter: string;
  revenue: number;
  units: number;
  share: number; // % of that year's revenue in the data
}

export function quarterly(rows: SalesRow[]): QuarterRow[] {
  const map = new Map<string, QuarterRow>();
  for (const r of rows) {
    const q = `Q${Math.floor(monthIndex(r.month) / 3) + 1}`;
    const key = `${r.year}-${q}`;
    const cur = map.get(key) ?? { year: r.year, quarter: q, revenue: 0, units: 0, share: 0 };
    cur.revenue += r.revenue;
    cur.units += r.units;
    map.set(key, cur);
  }
  const list = [...map.values()].sort((a, b) => a.year - b.year || a.quarter.localeCompare(b.quarter));
  const yearTotals = new Map<number, number>();
  for (const q of list) yearTotals.set(q.year, (yearTotals.get(q.year) ?? 0) + q.revenue);
  return list.map((q) => ({ ...q, share: (q.revenue / (yearTotals.get(q.year) || 1)) * 100 }));
}

export interface Forecast {
  points: Array<{ key: number; label: string; revenue: number }>;
  /** "seasonal": same month last year x trailing 12-month growth. "linear": least-squares trend. */
  method: "seasonal" | "linear";
  /** Seasonal: trailing 12-month growth in %. Linear: revenue change per month. */
  rate: number;
  /** Goodness of fit of the linear trend (linear method only). */
  r2: number | null;
}

const labelFor = (key: number) => `${MONTHS[key % 12].slice(0, 3)} ${Math.floor(key / 12)}`;

/**
 * Project `horizon` months ahead. With 24+ consecutive months the forecast is seasonal
 * (it respects the yearly pattern); otherwise it falls back to a linear trend. Needs 3+ points.
 */
export function forecast(series: MonthlyPoint[], horizon = 3): Forecast | null {
  if (series.length < 3) return null;
  const byKey = new Map(series.map((p) => [p.key, p.revenue]));
  const last = series[series.length - 1].key;
  const window = (end: number) => Array.from({ length: 12 }, (_, i) => byKey.get(end - i));
  const recent = window(last);
  const before = window(last - 12);
  const targets = Array.from({ length: horizon }, (_, i) => last + i + 1);

  if ([...recent, ...before].every((v) => v !== undefined) && targets.every((k) => byKey.has(k - 12))) {
    const growth = sum(recent as number[]) / sum(before as number[]);
    return {
      method: "seasonal",
      rate: (growth - 1) * 100,
      r2: null,
      points: targets.map((key) => ({ key, label: labelFor(key), revenue: Math.round(byKey.get(key - 12)! * growth) })),
    };
  }

  const xs = series.map((p) => p.key);
  const ys = series.map((p) => p.revenue);
  const n = xs.length;
  const mx = sum(xs) / n;
  const my = sum(ys) / n;
  const sxx = sum(xs.map((x) => (x - mx) ** 2));
  const sxy = sum(xs.map((x, i) => (x - mx) * (ys[i] - my)));
  const slope = sxx ? sxy / sxx : 0;
  const intercept = my - slope * mx;
  const ssTot = sum(ys.map((y) => (y - my) ** 2));
  const ssRes = sum(xs.map((x, i) => (ys[i] - (intercept + slope * x)) ** 2));
  return {
    method: "linear",
    rate: slope,
    r2: ssTot ? 1 - ssRes / ssTot : 1,
    points: targets.map((key) => ({ key, label: labelFor(key), revenue: Math.max(0, Math.round(intercept + slope * key)) })),
  };
}

export interface Insight {
  tone: "good" | "bad" | "neutral";
  text: string;
}

/** Plain-language observations about the filtered data. */
export function insights(rows: SalesRow[], all: SalesRow[] = rows, money = formatMoney): Insight[] {
  if (!rows.length) return [];
  const sorted = sortChronological(rows);
  const best = sorted.reduce((a, b) => (b.revenue > a.revenue ? b : a));
  const worst = sorted.reduce((a, b) => (b.revenue < a.revenue ? b : a));
  const out: Insight[] = [
    { tone: "good", text: `Best month: ${shortLabel(best)} with ${money(best.revenue)}.` },
    { tone: "bad", text: `Weakest month: ${shortLabel(worst)} with ${money(worst.revenue)}.` },
  ];

  // Seasonality: average revenue per calendar month relative to the overall monthly average.
  const avg = sum(all.map((r) => r.revenue)) / all.length;
  const byMonth = MONTHS.map((m) => {
    const list = all.filter((r) => r.month === m);
    return { m, index: list.length ? sum(list.map((r) => r.revenue)) / list.length / avg : 0 };
  }).filter((x) => x.index);
  if (byMonth.length >= 6) {
    const peak = byMonth.reduce((a, b) => (b.index > a.index ? b : a));
    const low = byMonth.reduce((a, b) => (b.index < a.index ? b : a));
    out.push({
      tone: "neutral",
      text: `Seasonality: ${peak.m} runs ${Math.round((peak.index - 1) * 100)}% above the monthly average; ${low.m} runs ${Math.round((1 - low.index) * 100)}% below.`,
    });
  }

  const k = kpis(rows, all);
  if (k.yoy !== null) {
    out.push({
      tone: k.yoy >= 0 ? "good" : "bad",
      text: `Revenue is ${k.yoy >= 0 ? "up" : "down"} ${Math.abs(k.yoy).toFixed(1)}% on the same months a year earlier.`,
    });
  }

  let streak = 0;
  for (let i = sorted.length - 1; i > 0 && sorted[i].revenue > sorted[i - 1].revenue && periodKey(sorted[i]) - periodKey(sorted[i - 1]) === 1; i--) streak++;
  if (streak >= 2) out.push({ tone: "good", text: `Revenue has grown ${streak} months in a row.` });

  return out;
}

export function toCSV(rows: SalesRow[], all: SalesRow[] = rows): string {
  const head = ["Year", "Month", "Revenue", "Units", "Average price", "MoM change %"];
  const lines = monthlySeries(rows, all).map((p) =>
    [p.year, p.month, p.revenue, p.units, p.avgPrice.toFixed(2), p.mom === null ? "" : p.mom.toFixed(1)].join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.year !== null) p.set("year", String(f.year));
  if (f.minRevenue) p.set("min", String(f.minRevenue));
  if (f.fromMonth !== 0) p.set("from", String(f.fromMonth + 1));
  if (f.toMonth !== 11) p.set("to", String(f.toMonth + 1));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function filtersFromQuery(search: string): Filters {
  const p = new URLSearchParams(search);
  const int = (v: string | null, lo: number, hi: number, d: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) && n >= lo && n <= hi ? n : d;
  };
  const year = p.get("year");
  return {
    year: year && /^\d{4}$/.test(year) ? Number(year) : null,
    minRevenue: int(p.get("min"), 0, 1e12, 0),
    fromMonth: int(p.get("from"), 1, 12, 1) - 1,
    toMonth: int(p.get("to"), 1, 12, 12) - 1,
  };
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export function compactMoney(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
