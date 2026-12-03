import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, Price, RequireLogin, StatusText, Steps } from "@/components/market/bits";
import { api, type ApiOrder } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/orders/$id")({
  head: () => pageHead("Order details", "Order details and timeline."),
  component: () => <RequireLogin><OrderDetail /></RequireLogin>,
});

function OrderDetail() {
  const { id } = Route.useParams(); const { auth } = useStore(); const [order, setOrder] = useState<ApiOrder | null>(null); const [error, setError] = useState("");
  useEffect(() => { if (auth) api<ApiOrder>(`/orders/${id}`, {}, auth.token).then(setOrder).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load order")); }, [auth, id]);
  if (error) return <Panel title="Order"><p className="text-destructive">{error}</p><Link to="/orders">Back to orders</Link></Panel>;
  if (!order) return <Panel title="Order">Loading order…</Panel>;
  const steps = ["Awaiting Payment", "Paid (in escrow)", "Shipped", "Finalized"];
  const current = order.status === "finalized" ? 3 : order.status === "shipped" ? 2 : order.status === "in_escrow" ? 1 : 0;
  return <div className="space-y-3">
    <div className="text-[12px] text-muted-foreground"><Link to="/orders">Orders</Link> » <span className="mono">{order.id}</span></div>
    <h1>Order <span className="mono">{order.id}</span> <StatusText s={order.status} /></h1>
    <Panel title="Status"><Steps steps={steps} current={current} /></Panel>
    <div className="grid gap-3 md:grid-cols-2"><Panel title="Items"><table className="tbl"><tbody>{order.items?.map((item) => <tr key={item.listing_id}><td><Link to="/listing/$id" params={{ id: item.listing_id }}>{item.quantity}x {item.title}</Link></td><td><Price usd={item.unit_price * item.quantity} stacked={false} /></td></tr>)}</tbody></table><div className="mt-2 text-right"><Price usd={order.total_usd} stacked={false} /></div></Panel>
      <Panel title="Timeline"><table className="tbl"><tbody><tr><td>Created</td><td className="mono">{order.created_at}</td></tr><tr><td>Current status</td><td><StatusText s={order.status} /></td></tr><tr><td>Payment</td><td>Simulated development escrow</td></tr></tbody></table></Panel></div>
  </div>;
}
