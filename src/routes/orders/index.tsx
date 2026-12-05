import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Panel, Price, RequireLogin, StatusText } from "@/components/market/bits";
import { usdToBtc, usdToXmr } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";
import { ordersRequest, updateOrderRequest, type ApiOrder } from "@/lib/api";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/orders/")({
  head: () => pageHead("Orders", "Your order history."),
  component: () => <RequireLogin><Orders /></RequireLogin>,
});

function Orders() {
  const { auth } = useStore();
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [error, setError] = useState("");
  useEffect(() => { if (auth) ordersRequest(auth.token).then(setOrders).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load orders")); }, [auth]);
  const set = async (id: string, status: "finalized" | "disputed") => { if (!auth) return; try { await updateOrderRequest(id, status, auth.token); setOrders((o) => o.map((x) => x.id === id ? { ...x, status } : x)); toast(`${id}: ${status}`); } catch (e) { toast(e instanceof Error ? e.message : "Could not update order"); } };
  const itemLabel = (o: ApiOrder) => o.items?.map((i) => `${i.quantity}x ${i.title}`).join(", ") ?? "View details";
  const actions = (o: ApiOrder) => <>
    <Link to="/orders/$id" params={{ id: o.id }} className="btn btn-sm">Details</Link>
    {(o.status === "shipped" || o.status === "in_escrow") && <button className="btn btn-sm btn-primary" onClick={() => set(o.id, "finalized")}>Finalize</button>}
    {(o.status === "shipped" || o.status === "in_escrow") && <button className="btn btn-sm btn-danger" onClick={() => set(o.id, "disputed")}>Dispute</button>}
    <Link to="/messages" className="btn btn-sm">Message vendor</Link>
  </>;
  return (
    <Panel title={`My Orders (${orders.length})`}>
      {error && <p className="mb-2 text-destructive">{error}</p>}

      {/* Mobile: stacked order cards. */}
      <div className="space-y-2 md:hidden">
        {orders.map((o) => (
          <div key={o.id} className="border border-border bg-row-alt p-2 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to="/orders/$id" params={{ id: o.id }} className="mono font-bold">{o.id}</Link>
              <StatusText s={o.status} />
            </div>
            <div className="mt-1 break-words">{itemLabel(o)}</div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">{o.vendor ?? "—"}</span>
              <Price usd={o.total_usd} stacked={false} />
            </div>
            <div className="mono mt-1 text-[10px] text-muted-foreground">{o.created_at}</div>
            <div className="mt-2 flex flex-wrap gap-1">{actions(o)}</div>
          </div>
        ))}
        {orders.length === 0 && <p className="py-4 text-center text-muted-foreground">No orders yet.</p>}
      </div>

      <div className="hidden overflow-x-auto md:block"><table className="tbl">
        <thead><tr><th>Order ID</th><th>Vendor</th><th>Item</th><th>Amount</th><th>Status</th><th>Date (UTC)</th><th>Actions</th></tr></thead>
        <tbody>{orders.map((o) => (
          <tr key={o.id}>
            <td className="mono"><Link to="/orders/$id" params={{ id: o.id }}>{o.id}</Link></td>
            <td className="text-muted-foreground">{o.vendor ?? "—"}</td>
            <td className="min-w-[180px]">{itemLabel(o)}</td>
            <td className="whitespace-nowrap"><span className="mono text-primary">${o.total_usd.toFixed(2)}</span><div className="mono text-[10px] text-muted-foreground">{usdToBtc(o.total_usd)} BTC / {usdToXmr(o.total_usd)} XMR</div></td>
            <td><StatusText s={o.status} /></td>
            <td className="mono whitespace-nowrap">{o.created_at}</td>
            <td className="whitespace-nowrap space-x-1">{actions(o)}</td>
          </tr>))}
        </tbody></table></div>
    </Panel>
  );
}
