import { useEffect, useState } from "react";
import { Panel } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";

type Row = Record<string, any>;

export function AdminDashboard() {
  const { auth } = useStore();
  const [overview, setOverview] = useState<Row | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!auth) return;
    let active = true;
    api<Row>("/admin/overview", {}, auth.token).then((data) => {
      if (active) setOverview(data);
    }).catch((error) => {
      if (active) setMessage(error instanceof Error ? error.message : "Could not load overview");
    });
    return () => { active = false; };
  }, [auth]);

  return <div className="space-y-3">
    <h1>Admin overview</h1>
    {message && <div className="border border-border bg-panel p-2 text-[12px]">{message}</div>}
    {overview && <>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(overview).filter(([key, value]) => typeof value !== "object" && key !== "range_days").map(([key, value]) => <Panel key={key} title={key.replaceAll("_", " ")}>
          <span className="mono text-lg text-heading">{typeof value === "number" && key.endsWith("_usd") ? `$${Number(value).toFixed(2)}` : String(value)}</span>
        </Panel>)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Top sellers"><div className="tbl-scroll"><table className="tbl">
          <thead><tr><th>Product</th><th>Units</th><th>Revenue</th></tr></thead>
          <tbody>{(overview["top_sellers"] || []).map((product: any) => <tr key={product.id}>
            <td>{product.title}</td>
            <td className="mono">{product.sold}</td>
            <td className="mono">${Number(product.revenue).toFixed(2)}</td>
          </tr>)}</tbody>
        </table></div></Panel>
        <Panel title="Recent revenue"><div className="tbl-scroll"><table className="tbl">
          <thead><tr><th>Date</th><th>Revenue</th></tr></thead>
          <tbody>{(overview["recent_revenue"] || []).map((point: any) => <tr key={point.date}>
            <td className="mono">{point.date}</td>
            <td className="mono">${Number(point.revenue).toFixed(2)}</td>
          </tr>)}</tbody>
        </table></div></Panel>
      </div>
    </>}
  </div>;
}
