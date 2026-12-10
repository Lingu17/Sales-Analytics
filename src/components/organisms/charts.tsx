import React from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { compactMoney, formatMoney, type Forecast, type MonthlyPoint, type QuarterRow } from "../../lib/analytics";

const PALETTE = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#db2777", "#4b5563"];
const AXIS = { fontSize: 12, fill: "#6b7280" };
const GRID = "#e5e7eb";
const money = (v: unknown) => formatMoney(Number(v));

export type TrendType = "bar" | "line" | "area" | "pie";

interface TrendChartProps {
  series: MonthlyPoint[];
  type: TrendType;
  forecast: Forecast | null;
}

/** Monthly revenue as bars/line/area (optionally with the forecast), or share by year as a pie. */
export const TrendChart: React.FC<TrendChartProps> = ({ series, type, forecast }) => {
  if (type === "pie") {
    const byYear = new Map<number, number>();
    for (const p of series) byYear.set(p.year, (byYear.get(p.year) ?? 0) + p.revenue);
    const data = [...byYear].map(([year, value]) => ({ name: String(year), value }));
    return (
      <ResponsiveContainer width="100%" height={340}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={70} outerRadius={120} paddingAngle={2}
            label={({ name, percent }) => `${name} · ${((percent ?? 0) * 100).toFixed(0)}%`}>
            {data.map((d, i) => <Cell key={d.name} fill={PALETTE[i % PALETTE.length]} />)}
          </Pie>
          <Tooltip formatter={money} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  const data: Array<{ label: string; revenue?: number; forecast?: number }> = series.map((p) => ({ label: p.label, revenue: p.revenue }));
  if (forecast && type !== "bar") {
    const last = data[data.length - 1];
    if (last) last.forecast = last.revenue; // join the dashed line to the actual series
    for (const f of forecast.points) data.push({ label: f.label, forecast: f.revenue });
  }
  const common = (
    <>
      <CartesianGrid stroke={GRID} vertical={false} />
      <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={16} />
      <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compactMoney} width={64} />
      <Tooltip formatter={money} />
      <Legend />
    </>
  );

  return (
    <ResponsiveContainer width="100%" height={340}>
      {type === "bar" ? (
        <BarChart data={data}>
          {common}
          <Bar dataKey="revenue" name="Revenue" fill={PALETTE[0]} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      ) : type === "line" ? (
        <LineChart data={data}>
          {common}
          <Line dataKey="revenue" name="Revenue" stroke={PALETTE[0]} strokeWidth={2} dot={{ r: 3 }} />
          {forecast && <Line dataKey="forecast" name="Forecast" stroke={PALETTE[2]} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} />}
        </LineChart>
      ) : (
        <AreaChart data={data}>
          <defs>
            <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PALETTE[0]} stopOpacity={0.25} />
              <stop offset="100%" stopColor={PALETTE[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {common}
          <Area dataKey="revenue" name="Revenue" stroke={PALETTE[0]} strokeWidth={2} fill="url(#rev)" />
          {forecast && <Area dataKey="forecast" name="Forecast" stroke={PALETTE[2]} strokeWidth={2} strokeDasharray="6 4" fill="transparent" />}
        </AreaChart>
      )}
    </ResponsiveContainer>
  );
};

/** One line per year over the calendar months. */
export const YoyChart: React.FC<{ data: Array<Record<string, number | string>>; years: number[] }> = ({ data, years }) => (
  <ResponsiveContainer width="100%" height={300}>
    <LineChart data={data}>
      <CartesianGrid stroke={GRID} vertical={false} />
      <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
      <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compactMoney} width={64} />
      <Tooltip formatter={money} />
      <Legend />
      {years.map((y, i) => (
        <Line key={y} dataKey={String(y)} name={String(y)} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={false} connectNulls />
      ))}
    </LineChart>
  </ResponsiveContainer>
);

/** Quarterly revenue grouped by year. */
export const QuarterChart: React.FC<{ rows: QuarterRow[] }> = ({ rows }) => {
  const years = [...new Set(rows.map((r) => r.year))];
  const data = ["Q1", "Q2", "Q3", "Q4"]
    .map((q) => {
      const entry: Record<string, number | string> = { quarter: q };
      for (const r of rows) if (r.quarter === q) entry[String(r.year)] = r.revenue;
      return entry;
    })
    .filter((e) => Object.keys(e).length > 1);
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="quarter" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={compactMoney} width={64} />
        <Tooltip formatter={money} />
        <Legend />
        {years.map((y, i) => (
          <Bar key={y} dataKey={String(y)} name={String(y)} fill={PALETTE[i % PALETTE.length]} radius={[4, 4, 0, 0]} maxBarSize={28} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
};
