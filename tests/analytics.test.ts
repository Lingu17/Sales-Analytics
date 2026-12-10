import { test } from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_SALES } from "../convex/sampleData.ts";
import {
  applyFilters, DEFAULT_FILTERS, filtersFromQuery, filtersToQuery, forecast, insights, kpis,
  monthlySeries, quarterly, sortChronological, toCSV, yearOverYear, yearsOf,
} from "../src/lib/analytics.ts";

const all = SAMPLE_SALES;

test("sample data covers 36 months across three years", () => {
  assert.equal(all.length, 36);
  assert.deepEqual(yearsOf(all), [2022, 2023, 2024]);
});

test("filters by year, revenue floor and month range, in date order", () => {
  const rows = applyFilters(all, { year: 2024, minRevenue: 150000, fromMonth: 0, toMonth: 11 });
  assert.ok(rows.every((r) => r.year === 2024 && r.revenue >= 150000));
  assert.deepEqual(rows.map((r) => r.month).slice(0, 2), ["May", "June"]);

  const q1 = applyFilters(all, { ...DEFAULT_FILTERS, fromMonth: 0, toMonth: 2 });
  assert.equal(q1.length, 9);
  assert.equal(sortChronological(q1)[0].year, 2022);
  // Reversed range is treated as the same range.
  assert.equal(applyFilters(all, { ...DEFAULT_FILTERS, fromMonth: 2, toMonth: 0 }).length, 9);
});

test("KPIs include totals, average price and growth", () => {
  const k = kpis(applyFilters(all, { ...DEFAULT_FILTERS, year: 2024 }), all);
  assert.equal(k.revenue, 1924000);
  assert.equal(k.months, 12);
  assert.ok(Math.abs(k.avgPrice - k.revenue / k.units) < 1e-9);
  // 2024 vs 2023: 1,924,000 / 1,509,000
  assert.ok(Math.abs((k.yoy ?? 0) - 27.5016567) < 1e-4);
  // Dec 2024 vs Nov 2024
  assert.ok(Math.abs((k.mom ?? 0) - ((210000 - 195000) / 195000) * 100) < 1e-9);
  const first = kpis(applyFilters(all, { ...DEFAULT_FILTERS, year: 2022 }), all);
  assert.equal(first.yoy, null);
});

test("monthly series carries month-over-month change across year boundaries", () => {
  const s = monthlySeries(applyFilters(all, { ...DEFAULT_FILTERS, year: 2023 }), all);
  assert.equal(s[0].label, "Jan 2023");
  assert.ok(s[0].mom !== null); // previous month is Dec 2022
  assert.equal(monthlySeries(applyFilters(all, { ...DEFAULT_FILTERS, year: 2022 }), all)[0].mom, null);
});

test("year-over-year table has one column per year", () => {
  const table = yearOverYear(all);
  assert.equal(table.length, 12);
  assert.deepEqual(Object.keys(table[0]).sort(), ["2022", "2023", "2024", "month"]);
  assert.equal(table[11]["2024"], 210000);
});

test("quarters sum to the yearly total", () => {
  const q = quarterly(all).filter((x) => x.year === 2024);
  assert.equal(q.length, 4);
  assert.equal(q.reduce((a, b) => a + b.revenue, 0), 1924000);
  assert.ok(Math.abs(q.reduce((a, b) => a + b.share, 0) - 100) < 1e-9);
});

test("forecast is seasonal with two full years, linear otherwise", () => {
  const f = forecast(monthlySeries(all));
  assert.ok(f);
  assert.equal(f!.method, "seasonal");
  assert.equal(f!.points.length, 3);
  assert.equal(f!.points[0].label, "Jan 2025");
  // Jan 2024 (125,000) x 2024/2023 growth (1,924,000 / 1,509,000)
  assert.equal(f!.points[0].revenue, Math.round(125000 * (1924000 / 1509000)));
  assert.ok(Math.abs(f!.rate - 27.5016567) < 1e-4);

  const lin = forecast(monthlySeries(applyFilters(all, { ...DEFAULT_FILTERS, year: 2024 }), all));
  assert.equal(lin!.method, "linear");
  assert.ok(lin!.rate > 0);
  assert.ok(lin!.r2! > 0.5 && lin!.r2! <= 1);
  assert.equal(forecast(monthlySeries(all.slice(0, 2))), null);
});

test("insights name the best and worst months", () => {
  const list = insights(applyFilters(all, { ...DEFAULT_FILTERS, year: 2024 }), all);
  assert.match(list[0].text, /Dec 2024/);
  assert.match(list[1].text, /Jan 2024/);
  assert.ok(list.some((i) => /Seasonality/.test(i.text)));
  assert.deepEqual(insights([], all), []);
});

test("CSV export and URL round-trip", () => {
  const csv = toCSV(applyFilters(all, { ...DEFAULT_FILTERS, year: 2022 }), all);
  const lines = csv.split("\n");
  assert.equal(lines.length, 13);
  assert.equal(lines[0], "Year,Month,Revenue,Units,Average price,MoM change %");
  assert.match(lines[1], /^2022,January,85000,620,137\.10,$/);

  const f = { year: 2023, minRevenue: 100000, fromMonth: 3, toMonth: 8 };
  assert.deepEqual(filtersFromQuery(filtersToQuery(f)), f);
  assert.equal(filtersToQuery(DEFAULT_FILTERS), "");
  assert.deepEqual(filtersFromQuery("?year=abc&min=-5&from=40"), DEFAULT_FILTERS);
});
