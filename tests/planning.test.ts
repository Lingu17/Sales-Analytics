import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_SALES } from "../convex/sampleData.ts";
import { DEFAULT_FILTERS, MONTHS, kpis, monthlySeries, type MonthlyPoint, type SalesRow } from "../src/lib/analytics.ts";
import {
  commission, noteKey, profitPlan, reorderPlan, saveView, setNote, shareSummary, targetStatus, unusualMonths, whatIf, yearEndProjection,
} from "../src/lib/planning.ts";

const rows = (revs: number[], year = 2024): SalesRow[] => revs.map((revenue, i) => ({ year, month: MONTHS[i], revenue, units: revenue / 10 }));
const series = (revs: number[]): MonthlyPoint[] => monthlySeries(rows(revs));

test("target status and year-end projection", () => {
  const data = rows([100, 100, 100, 130, 130, 130]);
  assert.equal(yearEndProjection(data), 690 + 130 * 6);
  const t = targetStatus(data, 2024, 1500);
  assert.equal(t.achieved, 690);
  assert.equal(t.monthsLeft, 6);
  assert.equal(t.neededPerMonth, 135);
  assert.equal(t.onTrack, false);
  assert.equal(targetStatus(data, 2024, 1400).onTrack, true);
  assert.equal(targetStatus(data, 2024, 0).pct, 0);
});

test("profit plan finds break-even and loss months", () => {
  const p = profitPlan(series([1000, 3000, 5000]), 40, 1600);
  assert.equal(p.breakEven, 4000);
  assert.deepEqual(p.months.map((m) => m.profit), [-1200, -400, 400]);
  assert.deepEqual(p.lossMonths, ["Jan 2024", "Feb 2024"]);
  assert.equal(profitPlan(series([1000]), 0, 100).breakEven, null);
});

test("what-if price and volume", () => {
  const r = whatIf({ revenue: 10000, units: 100 }, 10, -5);
  assert.equal(r.revenue, 10450);
  assert.equal(r.units, 95);
  assert.equal(Math.round(r.changePct * 10) / 10, 4.5);
});

test("reorder plan uses the last three months of demand", () => {
  const s = series([1000, 2000, 3000, 4000]); // units 100..400
  assert.deepEqual(reorderPlan(s, 50, 20), { demand: 300, safety: 60, order: 310 });
  assert.equal(reorderPlan(s, 9999, 20).order, 0);
});

test("commission with threshold and stretch bonus", () => {
  const c = commission(series([500, 1500, 3000]), 10, 1000, 2000, 5);
  assert.deepEqual(c.months.map((m) => m.amount), [0, 50, 100 + 150]);
  assert.equal(c.total, 300);
  assert.equal(commission(series([1500]), 10, 1000).total, 50);
});

test("unusual months against the trailing three-month average", () => {
  const u = unusualMonths(series([100, 100, 100, 150, 100, 105]));
  assert.deepEqual(u.map((x) => [x.label, x.diffPct]), [["Apr 2024", 50]]);
});

test("notes, saved views and the share summary", () => {
  let notes = setNote({}, noteKey({ year: 2024, month: "March" }), "  Holi   sale ");
  assert.deepEqual(notes, { "2024-03": "Holi sale" });
  assert.deepEqual(setNote(notes, "2024-03", " "), {});
  let views = saveView([], " Q1 ", { ...DEFAULT_FILTERS, fromMonth: 0, toMonth: 2 });
  views = saveView(views, "q1", DEFAULT_FILTERS);
  assert.equal(views.length, 1);
  assert.equal(saveView(views, "  ", DEFAULT_FILTERS), views);
  const k = kpis(SAMPLE_SALES);
  const text = shareSummary({ title: "Sales report", kpi: k, insights: [{ text: "Best month was May." }], notes,
    rows: SAMPLE_SALES, target: targetStatus(SAMPLE_SALES, 2024, 1) });
  assert.match(text, /^Sales report\n\nRevenue: \$/);
  assert.match(text, /Target 2024: .*on track/);
  assert.match(text, /- Best month was May\./);
  assert.match(text, /- Mar 2024: Holi sale/);
});
