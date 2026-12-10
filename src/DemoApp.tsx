import { Shell } from "./components/Shell";
import { Dashboard } from "./components/pages/Dashboard";
import { SAMPLE_SALES } from "../convex/sampleData";

const rows = SAMPLE_SALES.map((r, i) => ({ ...r, _id: `demo-${i}` }));

/** Runs without a backend: used when VITE_CONVEX_URL is not set. */
export default function DemoApp() {
  return (
    <Shell badge={<span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">Demo data</span>}>
      <Dashboard rows={rows} />
    </Shell>
  );
}
