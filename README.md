<p align="center">
  <img src="docs/assets/readme-hero.svg" alt="Sales Analytics: three years of sales, one dashboard" width="1200" />
</p>

<p align="center">
  <strong>An interactive sales dashboard with trends, forecasts and plain-language insights.</strong><br />
  Runs live on a Convex backend, or instantly in demo mode with no backend at all.
</p>

<p align="center">
  <a href="https://admired-meadowlark-784.convex.app"><img src="https://img.shields.io/badge/Live%20demo-Open%20dashboard-2563eb?style=for-the-badge" alt="Open the live Sales Analytics dashboard" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Vite-3178C6?style=flat-square" alt="TypeScript and Vite" />
  <img src="https://img.shields.io/badge/Backend-Convex-EE342F?style=flat-square" alt="Convex backend" />
  <img src="https://img.shields.io/badge/Charts-Recharts-22B5BF?style=flat-square" alt="Recharts" />
  <img src="https://img.shields.io/badge/tests-node%3Atest-339933?style=flat-square" alt="node:test" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#project-structure">Structure</a>
</p>

> On the live demo, choose **Sign in anonymously** to look around without creating an account.

---

## About

An interactive dashboard that turns monthly sales into answers. Filter by year, month range and minimum revenue, and every KPI, chart and table updates at once, with the view saved in the link so it can be shared.

It shows revenue against last year, a revenue trend with a seasonal three-month forecast, year-over-year and quarterly comparisons, written insights such as the best and weakest month, and a sortable monthly table with CSV export. A Planning toolkit answers the questions owners ask every week: am I on track for this year's target, where is break-even, what happens if I raise prices, how much stock should I reorder, what commission is due, and which months were unusual. Month notes, saved views and a copyable plain-text summary make it easy to report.

**Who it's for:** small business owners, sales managers and analysts.

**Modes:** demo mode runs on bundled sample data with no account. Live mode reads from a Convex backend with sign-in.

## Features

| Feature | What it does |
| :--- | :--- |
| **Live filters** | Year, month range and minimum monthly revenue. Every chart, KPI and table updates instantly; there is no Apply button. |
| **Shareable views** | Filters are kept in the URL (`?year=2024&from=4&to=9`), so a view can be bookmarked or sent to someone. |
| **KPI cards** | Revenue with change vs the same months a year earlier, units sold, average monthly revenue, average price per unit, latest month-over-month change and months in view. |
| **Revenue trend** | Area, line or bar chart of monthly revenue, or each year's share of revenue as a donut. |
| **Forecast** | The next three months as a dashed line. With two full years of data it is seasonal (same month last year × trailing 12-month growth); otherwise it uses a least-squares trend and shows R². |
| **Year over year** | One line per year across the calendar months, so seasonal patterns line up. |
| **Quarterly breakdown** | Revenue per quarter for each year, with each quarter's share of the year. |
| **Insights** | Best and weakest month, seasonality (how far the peak and low months sit from the average), year-on-year change and growth streaks, written as sentences. |
| **Monthly detail table** | Sortable by month, revenue, units, average price or month-over-month change; the best month is tagged. |
| **Export and print** | Download the filtered months as CSV, or print a clean report (controls are hidden in print). |
| **Demo mode** | Without `VITE_CONVEX_URL` the app runs on the bundled sample data: no account, no backend. |
| **Sign-in** | Password or anonymous sign-in through Convex Auth in live mode. |

### Planning toolkit

Ten everyday tools under the charts, for owners and sales teams. Inputs are saved in the browser.

| # | Tool | What it does |
| :--- | :--- | :--- |
| 1 | **Yearly target** | Progress bar towards a revenue target, and how much each remaining month must bring in. |
| 2 | **Year-end projection** | Revenue so far plus the recent three-month pace for the months left; green when the target will be met. |
| 3 | **Profit & break-even** | Gross margin and fixed monthly costs give the break-even revenue, profit for the months in view and the months that ran at a loss. |
| 4 | **Price & volume what-if** | "Raise prices 5% and lose 3% of volume": new revenue, units and the difference. |
| 5 | **Reorder planner** | Expected demand from the last three months plus safety stock, minus units on hand: how many to order now. |
| 6 | **Sales commission** | Commission on revenue above a monthly threshold, per month and in total. |
| 7 | **Unusual months** | Months 20% or more above or below the average of the three months before them. |
| 8 | **Month notes** | Write down what happened ("Diwali sale", "supplier delay") so spikes and dips make sense later. |
| 9 | **Saved views** | Name and keep filter sets such as "Q2 2024" and switch with one click. |
| 10 | **Copy summary** | A plain-text report (revenue, change, target status, highlights, notes) ready to paste into an email or chat. |

The calculations are in [`src/lib/planning.ts`](src/lib/planning.ts) with unit tests in [`tests/planning.test.ts`](tests/planning.test.ts).

## How it works

```mermaid
flowchart LR
    subgraph Browser
      UI[Dashboard] --> A[src/lib/analytics.ts<br/>filters, KPIs, forecast, insights]
    end
    UI -->|live mode: useQuery| Q[Convex query getSalesData]
    UI -->|seed once| M[initializeSalesData]
    Q --> DB[(Convex salesData)]
    M --> DB
    UI -.->|demo mode| S[convex/sampleData.ts]
```

- All analysis lives in [`src/lib/analytics.ts`](src/lib/analytics.ts): pure TypeScript with no React or Convex, covered by unit tests.
- The app loads every month once and filters in the browser. Year-over-year and month-over-month figures always look up the previous period in the full data, so they stay correct when the view is filtered.
- [`convex/sampleData.ts`](convex/sampleData.ts) is shared by the Convex seed mutation and demo mode, so both show the same numbers.
- `src/main.tsx` loads the Convex client only when `VITE_CONVEX_URL` is set; demo mode never downloads it.

The data is **sample data**: 36 months (2022–2024) of electronics sales for North America, from $85,000 to $210,000 revenue and 620 to 1,580 units per month, with growth and seasonal patterns.

## Run locally

Requirements: **Node.js 22.6+** (for the TypeScript tests; the app itself runs on 18+).

```bash
git clone https://github.com/Lingu17/Sales-Analytics.git
cd Sales-Analytics
npm install
```

**Demo mode** (no account needed):

```bash
npm run demo
```

**Live mode** with your own Convex deployment:

```bash
npm run dev
```

`npm run dev` starts Vite and `convex dev` together. On first run Convex asks you to log in and create or pick a deployment, then writes `.env.local` with `VITE_CONVEX_URL`. Sign in (or continue anonymously) and the sample data is seeded once.

| Script | Purpose |
| :--- | :--- |
| `npm run demo` | Frontend on sample data, no backend |
| `npm run dev` | Frontend and Convex backend together |
| `npm test` | Unit tests for the analytics module |
| `npm run lint` | ESLint plus type checks for the app and Convex functions |
| `npm run build` / `npm run build:demo` | Production build (live / demo) |

## Project structure

```text
Sales-Analytics/
├── convex/
│   ├── schema.ts          salesData table with year indexes, auth tables
│   ├── salesData.ts       Seed mutation and queries
│   ├── sampleData.ts      36 months of sample sales (also used by demo mode)
│   └── auth.ts            Password and anonymous sign-in
├── src/
│   ├── lib/analytics.ts   Filters, KPIs, series, quarters, forecast, insights, CSV, URL state
│   ├── components/
│   │   ├── atoms/         Card, Button, Input
│   │   ├── molecules/     FilterBar
│   │   ├── organisms/     KpiGrid, charts (trend, year over year, quarters), MonthlyTable
│   │   └── pages/         Dashboard, ConvexDashboard
│   ├── App.tsx            Live mode: sign-in gate
│   ├── DemoApp.tsx        Demo mode
│   └── main.tsx           Chooses live or demo mode
└── tests/analytics.test.ts
```

The project started from a [Convex Chef](https://chef.convex.dev) template; the original notes are in [`CHEF_README.md`](CHEF_README.md).

## Creator

**Lingraj Malipatil** · [GitHub @Lingu17](https://github.com/Lingu17) · [LinkedIn](https://www.linkedin.com/in/lingraj-malipatil-a2735a241/)
