/** Everyday planning tools for a sales team: targets, profit, what-if, stock, commission, notes and saved views. Pure functions. */
import { formatMoney, monthIndex, sortChronological, shortLabel, type Filters, type Kpis, type MonthlyPoint, type SalesRow } from "./analytics.ts";

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
const round = (v: number) => Math.round(v);

export interface TargetStatus {
  year: number; achieved: number; target: number; pct: number; monthsLeft: number;
  neededPerMonth: number; projected: number; onTrack: boolean;
}

/** Progress towards a yearly revenue target and what each remaining month must bring in. */
export function targetStatus(rows: SalesRow[], year: number, target: number): TargetStatus {
  const yearRows = sortChronological(rows.filter((r) => r.year === year));
  const achieved = yearRows.reduce((s, r) => s + r.revenue, 0);
  const monthsLeft = 12 - new Set(yearRows.map((r) => r.month)).size;
  const t = num(target);
  return {
    year, achieved, target: t,
    pct: t ? Math.min(999, (achieved / t) * 100) : 0,
    monthsLeft,
    neededPerMonth: monthsLeft ? Math.max(0, round((t - achieved) / monthsLeft)) : 0,
    projected: yearEndProjection(yearRows),
    onTrack: t > 0 && yearEndProjection(yearRows) >= t,
  };
}

/** Year-end revenue: months so far plus the average of the last three months for each month left. */
export function yearEndProjection(yearRows: SalesRow[]): number {
  const sorted = sortChronological(yearRows);
  const done = sorted.reduce((s, r) => s + r.revenue, 0);
  const left = 12 - new Set(sorted.map((r) => r.month)).size;
  const recent = sorted.slice(-3);
  const avg = recent.length ? recent.reduce((s, r) => s + r.revenue, 0) / recent.length : 0;
  return round(done + avg * left);
}

export interface ProfitMonth { label: string; revenue: number; profit: number; aboveBreakEven: boolean }

/** Gross margin minus fixed monthly costs; break-even revenue = fixed costs ÷ margin. */
export function profitPlan(series: MonthlyPoint[], marginPct: number, fixedCosts: number) {
  const margin = Math.min(100, num(marginPct)) / 100;
  const fixed = num(fixedCosts);
  const breakEven = margin > 0 ? round(fixed / margin) : null;
  const months: ProfitMonth[] = series.map((p) => {
    const profit = round(p.revenue * margin - fixed);
    return { label: p.label, revenue: p.revenue, profit, aboveBreakEven: profit >= 0 };
  });
  return {
    breakEven, months,
    totalProfit: months.reduce((s, m) => s + m.profit, 0),
    lossMonths: months.filter((m) => !m.aboveBreakEven).map((m) => m.label),
  };
}

/** Revenue if price and volume change by the given percentages. */
export function whatIf(kpi: Pick<Kpis, "revenue" | "units">, pricePct: number, volumePct: number) {
  const p = 1 + (Number(pricePct) || 0) / 100;
  const v = 1 + (Number(volumePct) || 0) / 100;
  const units = round(kpi.units * Math.max(0, v));
  const revenue = round(kpi.revenue * Math.max(0, p) * Math.max(0, v));
  return { revenue, units, change: revenue - kpi.revenue, changePct: kpi.revenue ? ((revenue - kpi.revenue) / kpi.revenue) * 100 : 0 };
}

/** Units to order for next month: expected demand plus safety stock, minus what is on hand. */
export function reorderPlan(series: MonthlyPoint[], onHand: number, safetyPct: number) {
  const recent = series.slice(-3);
  const demand = recent.length ? round(recent.reduce((s, p) => s + p.units, 0) / recent.length) : 0;
  const safety = round(demand * Math.min(100, num(safetyPct)) / 100);
  return { demand, safety, order: Math.max(0, demand + safety - round(num(onHand))) };
}

/** Commission on revenue above a monthly threshold, with an optional bonus rate above a stretch level. */
export function commission(series: MonthlyPoint[], ratePct: number, threshold: number, stretch = 0, stretchRatePct = 0) {
  const rate = num(ratePct) / 100;
  const bonus = num(stretchRatePct) / 100;
  const months = series.map((p) => {
    const base = Math.max(0, Math.min(p.revenue, stretch > threshold ? stretch : p.revenue) - num(threshold)) * rate;
    const extra = stretch > threshold ? Math.max(0, p.revenue - stretch) * (rate + bonus) : 0;
    return { label: p.label, amount: round(base + extra) };
  });
  return { months, total: months.reduce((s, m) => s + m.amount, 0) };
}

/** Months that are unusually high or low against the average of the three months before them. */
export function unusualMonths(series: MonthlyPoint[], thresholdPct = 20) {
  const out: Array<{ label: string; revenue: number; baseline: number; diffPct: number }> = [];
  for (let i = 3; i < series.length; i++) {
    const baseline = (series[i - 1].revenue + series[i - 2].revenue + series[i - 3].revenue) / 3;
    const diffPct = baseline ? ((series[i].revenue - baseline) / baseline) * 100 : 0;
    if (Math.abs(diffPct) >= thresholdPct) out.push({ label: series[i].label, revenue: series[i].revenue, baseline: round(baseline), diffPct: Math.round(diffPct) });
  }
  return out;
}

export type Notes = Record<string, string>;
export const noteKey = (row: Pick<SalesRow, "year" | "month">) => `${row.year}-${String(monthIndex(row.month) + 1).padStart(2, "0")}`;

export function setNote(notes: Notes, key: string, text: string): Notes {
  const next = { ...notes };
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 200);
  if (clean) next[key] = clean;
  else delete next[key];
  return next;
}

export interface SavedView { name: string; filters: Filters }
export function saveView(views: SavedView[], name: string, filters: Filters): SavedView[] {
  const n = name.replace(/\s+/g, " ").trim().slice(0, 40);
  if (!n) return views;
  return [{ name: n, filters: { ...filters } }, ...views.filter((v) => v.name.toLowerCase() !== n.toLowerCase())].slice(0, 12);
}

/** A short plain-text summary to paste into an email or chat. */
export function shareSummary(opts: {
  title: string; kpi: Kpis; insights: Array<{ text: string }>; target?: TargetStatus | null; notes?: Notes; rows?: SalesRow[];
}): string {
  const { title, kpi, insights, target, notes = {}, rows = [] } = opts;
  const lines = [title, "", `Revenue: ${formatMoney(kpi.revenue)}${kpi.yoy === null ? "" : ` (${kpi.yoy >= 0 ? "+" : ""}${kpi.yoy.toFixed(1)}% vs last year)`}`,
    `Units: ${kpi.units.toLocaleString("en-US")} · Avg per month: ${formatMoney(kpi.avgMonthlyRevenue)}`];
  if (target && target.target) {
    lines.push(`Target ${target.year}: ${target.pct.toFixed(0)}% of ${formatMoney(target.target)} · ${target.onTrack ? "on track" : `needs ${formatMoney(target.neededPerMonth)}/month`}`);
  }
  if (insights.length) lines.push("", "Highlights:", ...insights.slice(0, 4).map((i) => `- ${i.text}`));
  const noted = sortChronological(rows).filter((r) => notes[noteKey(r)]);
  if (noted.length) lines.push("", "Notes:", ...noted.map((r) => `- ${shortLabel(r)}: ${notes[noteKey(r)]}`));
  return lines.join("\n") + "\n";
}
