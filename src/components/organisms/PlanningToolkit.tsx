import React, { useEffect, useMemo, useState } from "react";
import { formatMoney, type Kpis, type MonthlyPoint, type SalesRow } from "../../lib/analytics";
import {
  commission, noteKey, profitPlan, reorderPlan, setNote, targetStatus, unusualMonths, whatIf, type Notes,
} from "../../lib/planning";
import { Card } from "../atoms/Card";
import { cn } from "../../lib/utils";

const SETTINGS_KEY = "sales-analytics:planning";
const DEFAULTS = { target: 1_800_000, margin: 35, fixedCosts: 40_000, price: 5, volume: -3, onHand: 400, safety: 20, rate: 3, threshold: 100_000 };
type Settings = typeof DEFAULTS;

function load(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return DEFAULTS; }
}

const Num: React.FC<{ label: string; value: number; onChange: (v: number) => void; suffix?: string; step?: number }> = ({ label, value, onChange, suffix, step = 1 }) => (
  <label className="grid gap-1 text-xs font-medium text-gray-600">
    {label}
    <span className="flex items-center gap-1">
      <input type="number" step={step} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Number(e.target.value))}
        className="h-9 w-full min-w-0 rounded-md border border-gray-300 px-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
      {suffix && <span className="text-gray-500">{suffix}</span>}
    </span>
  </label>
);

const Stat: React.FC<{ label: string; value: string; tone?: "good" | "bad" }> = ({ label, value, tone }) => (
  <div className="rounded-md bg-gray-50 px-3 py-2">
    <div className="text-xs text-gray-500">{label}</div>
    <div className={cn("text-base font-semibold tabular-nums", tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-700" : "text-gray-900")}>{value}</div>
  </div>
);

interface Props {
  rows: SalesRow[];
  filtered: SalesRow[];
  series: MonthlyPoint[];
  summary: Kpis;
  year: number;
  notes: Notes;
  onNotes: (n: Notes) => void;
}

export const PlanningToolkit: React.FC<Props> = ({ rows, filtered, series, summary, year, notes, onNotes }) => {
  const [s, setS] = useState<Settings>(load);
  const set = (key: keyof Settings) => (v: number) => setS((prev) => ({ ...prev, [key]: v }));
  useEffect(() => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* storage blocked */ } }, [s]);

  const target = useMemo(() => targetStatus(rows, year, s.target), [rows, year, s.target]);
  const profit = useMemo(() => profitPlan(series, s.margin, s.fixedCosts), [series, s.margin, s.fixedCosts]);
  const sim = useMemo(() => whatIf(summary, s.price, s.volume), [summary, s.price, s.volume]);
  const stock = useMemo(() => reorderPlan(series, s.onHand, s.safety), [series, s.onHand, s.safety]);
  const pay = useMemo(() => commission(series, s.rate, s.threshold), [series, s.rate, s.threshold]);
  const odd = useMemo(() => unusualMonths(series), [series]);
  const [noteMonth, setNoteMonth] = useState("");
  const [noteText, setNoteText] = useState("");
  const months = useMemo(() => [...filtered].reverse(), [filtered]);
  const chosen = noteMonth || (months[0] ? noteKey(months[0]) : "");

  return (
    <section aria-labelledby="planning-title" className="space-y-4">
      <div>
        <h2 id="planning-title" className="text-lg font-semibold text-gray-900">Planning toolkit</h2>
        <p className="text-sm text-gray-600">Everyday answers for the months in view. Your numbers are saved in this browser.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Yearly target">
          <Num label={`Revenue target for ${year}`} value={s.target} onChange={set("target")} step={10000} />
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={Math.round(target.pct)} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn("h-full rounded-full", target.onTrack ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${Math.min(100, target.pct)}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Achieved" value={`${formatMoney(target.achieved)} · ${target.pct.toFixed(0)}%`} />
            <Stat label="Year-end projection" value={formatMoney(target.projected)} tone={target.onTrack ? "good" : "bad"} />
          </div>
          <p className="mt-3 text-sm text-gray-700">
            {target.monthsLeft === 0
              ? `${year} is complete: ${target.achieved >= target.target ? "target met" : `${formatMoney(target.target - target.achieved)} short`}.`
              : target.onTrack ? `On track at the recent pace. ${target.monthsLeft} months left.`
                : `Needs ${formatMoney(target.neededPerMonth)} a month for the remaining ${target.monthsLeft} months.`}
          </p>
        </Card>

        <Card title="Profit & break-even">
          <div className="grid grid-cols-2 gap-3">
            <Num label="Gross margin" value={s.margin} onChange={set("margin")} suffix="%" />
            <Num label="Fixed costs / month" value={s.fixedCosts} onChange={set("fixedCosts")} step={1000} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Break-even revenue" value={profit.breakEven === null ? "—" : formatMoney(profit.breakEven)} />
            <Stat label="Profit in view" value={formatMoney(profit.totalProfit)} tone={profit.totalProfit >= 0 ? "good" : "bad"} />
          </div>
          <p className="mt-3 text-sm text-gray-700">
            {profit.lossMonths.length ? `Below break-even in ${profit.lossMonths.length} month${profit.lossMonths.length === 1 ? "" : "s"}: ${profit.lossMonths.slice(0, 5).join(", ")}${profit.lossMonths.length > 5 ? " and more" : ""}.` : "Every month in view covers its fixed costs."}
          </p>
        </Card>

        <Card title="Price & volume what-if">
          <div className="grid grid-cols-2 gap-3">
            <Num label="Price change" value={s.price} onChange={set("price")} suffix="%" />
            <Num label="Volume change" value={s.volume} onChange={set("volume")} suffix="%" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="New revenue" value={formatMoney(sim.revenue)} />
            <Stat label="Difference" value={`${sim.change >= 0 ? "+" : ""}${formatMoney(sim.change)} (${sim.changePct >= 0 ? "+" : ""}${sim.changePct.toFixed(1)}%)`} tone={sim.change >= 0 ? "good" : "bad"} />
          </div>
          <p className="mt-3 text-xs text-gray-500">Applied to the {summary.months} months in view ({summary.units.toLocaleString("en-US")} → {sim.units.toLocaleString("en-US")} units).</p>
        </Card>

        <Card title="Reorder planner">
          <div className="grid grid-cols-2 gap-3">
            <Num label="Units in stock" value={s.onHand} onChange={set("onHand")} step={10} />
            <Num label="Safety stock" value={s.safety} onChange={set("safety")} suffix="%" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Stat label="Expected demand" value={stock.demand.toLocaleString("en-US")} />
            <Stat label="Safety" value={stock.safety.toLocaleString("en-US")} />
            <Stat label="Order now" value={stock.order.toLocaleString("en-US")} tone={stock.order ? "bad" : "good"} />
          </div>
          <p className="mt-3 text-xs text-gray-500">Demand is the average of the last three months in view.</p>
        </Card>

        <Card title="Sales commission">
          <div className="grid grid-cols-2 gap-3">
            <Num label="Commission rate" value={s.rate} onChange={set("rate")} suffix="%" step={0.5} />
            <Num label="Paid above / month" value={s.threshold} onChange={set("threshold")} step={5000} />
          </div>
          <div className="mt-3"><Stat label="Total for months in view" value={formatMoney(pay.total)} /></div>
          <ul className="mt-3 max-h-28 space-y-1 overflow-y-auto text-sm">
            {pay.months.filter((m) => m.amount > 0).slice(-6).reverse().map((m) => (
              <li key={m.label} className="flex justify-between tabular-nums"><span className="text-gray-600">{m.label}</span><span>{formatMoney(m.amount)}</span></li>
            ))}
          </ul>
        </Card>

        <Card title="Unusual months">
          {odd.length ? (
            <ul className="space-y-2 text-sm">
              {odd.slice(-6).reverse().map((o) => (
                <li key={o.label} className="flex items-start gap-2">
                  <span className={cn("mt-0.5 rounded px-1.5 text-xs font-semibold", o.diffPct > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
                    {o.diffPct > 0 ? "+" : ""}{o.diffPct}%
                  </span>
                  <span className="text-gray-700">{o.label}: {formatMoney(o.revenue)} vs a 3-month average of {formatMoney(o.baseline)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-gray-600">No month differs from its recent average by 20% or more.</p>}
        </Card>

        <Card title="Month notes" className="md:col-span-2 xl:col-span-3">
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (chosen) { onNotes(setNote(notes, chosen, noteText)); setNoteText(""); } }}>
            <select value={chosen} onChange={(e) => { setNoteMonth(e.target.value); setNoteText(notes[e.target.value] || ""); }} aria-label="Month"
              className="h-9 rounded-md border border-gray-300 px-2 text-sm">
              {months.map((r) => <option key={noteKey(r)} value={noteKey(r)}>{r.month.slice(0, 3)} {r.year}</option>)}
            </select>
            <input value={noteText} onChange={(e) => setNoteText(e.target.value)} maxLength={200} aria-label="Note"
              placeholder="What happened? e.g. Diwali sale, new store opened, supplier delay"
              className="h-9 min-w-0 flex-1 rounded-md border border-gray-300 px-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            <button type="submit" className="h-9 rounded-md bg-gray-900 px-4 text-sm font-medium text-white hover:bg-gray-700">Save note</button>
          </form>
          {Object.keys(notes).length > 0 ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {Object.entries(notes).sort(([a], [b]) => b.localeCompare(a)).map(([key, text]) => (
                <li key={key} className="flex items-start justify-between gap-2 rounded-md bg-gray-50 px-3 py-2 text-sm">
                  <span><span className="font-medium tabular-nums text-gray-900">{key}</span> <span className="text-gray-700">{text}</span></span>
                  <button type="button" onClick={() => onNotes(setNote(notes, key, ""))} className="text-xs text-gray-500 hover:text-red-600" aria-label={`Delete note for ${key}`}>Delete</button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-gray-500">Notes explain spikes and dips later and are included in the shared summary.</p>}
        </Card>
      </div>
    </section>
  );
};
