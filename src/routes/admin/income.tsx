import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/income")({
  head: () => pageHead("Income", "Revenue and income analytics."),
  component: () => <RequireLogin admin><IncomePage /></RequireLogin>,
});

type RevenuePoint = { date: string; revenue: number };
type TopSeller = { id: string; title: string; sold: number; revenue: number };
type Overview = {
  revenue_usd: number;
  paid_revenue_usd: number;
  order_count: number;
  avg_order_usd: number;
  top_sellers: TopSeller[];
  recent_revenue: RevenuePoint[];
};

function buildChart(points: RevenuePoint[], width = 760) {
  const height = width < 480 ? 220 : 260;
  const padding = { left: width < 480 ? 44 : 52, right: 16, top: 16, bottom: 30 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const maximum = Math.max(1, ...points.map((point) => point.revenue));
  const step = points.length > 1 ? innerWidth / (points.length - 1) : 0;
  const coords = points.map((point, index) => ({
    ...point,
    x: padding.left + index * step,
    y: padding.top + innerHeight - (point.revenue / maximum) * innerHeight,
  }));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const baseline = padding.top + innerHeight;
  const area = coords.length
    ? `${line} L${coords[coords.length - 1]!.x.toFixed(1)},${baseline} L${coords[0]!.x.toFixed(1)},${baseline} Z`
    : "";
  const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => ({
    y: padding.top + innerHeight * (1 - fraction),
    value: maximum * fraction,
  }));
  const labelStep = Math.max(1, Math.ceil(coords.length / 6));
  const labels = coords.filter((_, index) => index === 0 || index === coords.length - 1 || index % labelStep === 0);
  return { width, height, padding, innerHeight, coords, line, area, grid, labels };
}

function IncomePage() {
  const { auth } = useStore();
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) return;
    let active = true;
    setLoading(true);
    setError("");
    api<Overview>(`/admin/overview?range=${range}`, {}, auth.token)
      .then((payload) => { if (active) setData(payload); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load income"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [auth, range]);

  const recent = data?.recent_revenue ?? [];
  const chartHostRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(760);
  useEffect(() => {
    const host = chartHostRef.current;
    if (!host) return;
    const measure = () => setChartWidth(Math.max(280, Math.round(host.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  const chart = useMemo(() => buildChart(recent, chartWidth), [recent, chartWidth]);
  const paid = data?.paid_revenue_usd ?? 0;
  const gross = data?.revenue_usd ?? 0;
  const orders = data?.order_count ?? 0;
  const averageOrder = data?.avg_order_usd ?? 0;
  const topSellers = data?.top_sellers ?? [];

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1>Income</h1>
      <select className="inp" value={range} onChange={(event) => setRange(event.target.value)} aria-label="Income period">
        <option value="7d">7 days</option>
        <option value="30d">30 days</option>
        <option value="90d">90 days</option>
      </select>
    </div>
    {error && <p className="text-destructive">{error}</p>}
    {loading && !data && <p className="text-[12px] text-muted-foreground">Loading income…</p>}

    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      <Panel title="Paid income"><b className="mono text-lg">${paid.toFixed(2)}</b></Panel>
      <Panel title="Gross volume"><b className="mono text-lg">${gross.toFixed(2)}</b></Panel>
      <Panel title="Market fees (5%)"><b className="mono text-lg">${(paid * 0.05).toFixed(2)}</b></Panel>
      <Panel title="Orders"><b className="mono text-lg">{orders}</b></Panel>
      <Panel title="Average order"><b className="mono text-lg">${averageOrder.toFixed(2)}</b></Panel>
    </div>

    <Panel title="Income chart">
      <div ref={chartHostRef} className="w-full">
        {recent.length === 0 ? <p className="text-[12px] text-muted-foreground">No data for this period.</p> : (
          <svg viewBox={`0 0 ${chart.width} ${chart.height}`} className="block h-auto w-full border border-border bg-field" role="img" aria-label="Daily income chart">
            {chart.grid.map((line, index) => (
              <g key={index}>
                <line x1={chart.padding.left} x2={chart.width - chart.padding.right} y1={line.y} y2={line.y} stroke="var(--border)" strokeWidth="1" />
                <text x={chart.padding.left - 6} y={line.y + 3} textAnchor="end" fontSize={chartWidth < 480 ? 10 : 9} fill="var(--muted-foreground)">${line.value.toFixed(0)}</text>
              </g>
            ))}
            {chart.area && <path d={chart.area} fill="var(--primary)" fillOpacity="0.12" />}
            {chart.line && <path d={chart.line} fill="none" stroke="var(--primary)" strokeWidth="2" />}
            {chart.coords.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="2.5" fill="var(--primary)"><title>{point.date}: ${point.revenue.toFixed(2)}</title></circle>)}
            {chart.labels.map((point) => <text key={point.date} x={point.x} y={chart.height - 10} textAnchor="middle" fontSize={chartWidth < 480 ? 10 : 9} fill="var(--muted-foreground)">{point.date.slice(5)}</text>)}
          </svg>
        )}
      </div>
      <div className="mt-1 flex flex-wrap justify-between gap-2 text-[11px] text-muted-foreground">
        <span>Period revenue: <b className="mono text-heading">${paid.toFixed(2)}</b></span>
        <span>{recent.length} day(s) · hover a point for the exact amount</span>
      </div>
    </Panel>

    <div className="grid gap-3 lg:grid-cols-2">
      <Panel title="Best-selling products">
        <div className="tbl-scroll"><table className="tbl">
          <thead><tr><th>Rank</th><th>Product</th><th>Units</th><th>Revenue</th></tr></thead>
          <tbody>{topSellers.map((product, index) => <tr key={product.id}>
            <td>{index + 1}</td><td className="min-w-[180px]">{product.title}</td>
            <td className="mono">{product.sold}</td><td className="mono">${product.revenue.toFixed(2)}</td>
          </tr>)}</tbody>
        </table></div>
        {topSellers.length === 0 && <p className="mt-2 text-[12px] text-muted-foreground">No sales in this period.</p>}
      </Panel>
      <Panel title="Income by product">
        <div className="space-y-2">
          {topSellers.slice(0, 5).map((product) => (
            <div key={product.id}>
              <div className="flex justify-between gap-2 text-[12px]"><span className="truncate">{product.title}</span><span className="mono">{paid ? ((product.revenue / paid) * 100).toFixed(1) : "0.0"}%</span></div>
              <div className="h-2 bg-field"><div className="h-2 bg-primary" style={{ width: `${paid ? Math.min(100, (product.revenue / paid) * 100) : 0}%` }} /></div>
            </div>
          ))}
          {topSellers.length === 0 && <p className="text-[12px] text-muted-foreground">No category data yet.</p>}
        </div>
      </Panel>
    </div>
  </div>;
}
