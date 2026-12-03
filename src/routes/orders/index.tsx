import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Panel, RequireLogin, StatusText } from "@/components/market/bits";
import { orders as seed, usdToBtc, usdToXmr, type Order } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/orders/")({
  head: () => pageHead("Orders", "Your order history."),
  component: () => <RequireLogin><Orders /></RequireLogin>,
});

function Orders() {
  const [orders, setOrders] = useState<Order[]>(seed);
  const set = (id: string, status: Order["status"]) => { setOrders((o) => o.map((x) => (x.id === id ? { ...x, status } : x))); toast(`${id}: ${status}`); };
  return (
    <Panel title={`My Orders (${orders.length})`}>
      <div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>Order ID</th><th>Vendor</th><th>Item</th><th>Amount</th><th>Status</th><th>Date (UTC)</th><th>Actions</th></tr></thead>
        <tbody>{orders.map((o) => (
          <tr key={o.id}>
            <td className="mono"><Link to="/orders/$id" params={{ id: o.id }}>{o.id}</Link></td>
            <td><Link to="/vendor/$name" params={{ name: o.vendor }}>{o.vendor}</Link></td>
            <td className="min-w-[180px]">{o.qty}x {o.item}</td>
            <td className="whitespace-nowrap"><span className="mono text-primary">${o.usd.toFixed(2)}</span><div className="mono text-[10px] text-muted-foreground">{o.coin === "BTC" ? `${usdToBtc(o.usd)} BTC` : `${usdToXmr(o.usd)} XMR`}</div></td>
            <td><StatusText s={o.status} /></td>
            <td className="mono whitespace-nowrap">{o.date}</td>
            <td className="whitespace-nowrap space-x-1">
              <Link to="/orders/$id" params={{ id: o.id }} className="btn btn-sm">Details</Link>
              {(o.status === "Shipped" || o.status === "In Escrow") && <button className="btn btn-sm btn-primary" onClick={() => set(o.id, "Finalized")}>Finalize</button>}
              {(o.status === "Shipped" || o.status === "In Escrow") && <button className="btn btn-sm btn-danger" onClick={() => set(o.id, "Disputed")}>Dispute</button>}
              <Link to="/messages" className="btn btn-sm">Message vendor</Link>
            </td>
          </tr>))}
        </tbody></table></div>
    </Panel>
  );
}
