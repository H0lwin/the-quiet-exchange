import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { Panel, Price, RequireLogin, StatusText, Steps } from "@/components/market/bits";
import { DEPOSIT_XMR, orders, type Msg } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/orders/$id")({
  loader: ({ params }) => { const o = orders.find((x) => x.id === params.id); if (!o) throw notFound(); return o; },
  head: ({ loaderData }) => pageHead(`Order ${loaderData?.id ?? ""}`, "Order details and timeline."),
  component: () => <RequireLogin><OrderDetail /></RequireLogin>,
  notFoundComponent: () => <div className="panel p-4">Order not found. <Link to="/orders">Back to orders</Link></div>,
  errorComponent: () => <div className="panel p-4 text-destructive">Could not load order.</div>,
});

const stepIdx: Record<string, number> = { "Awaiting Payment": 0, "In Escrow": 1, Shipped: 2, Finalized: 4, Disputed: 2, Cancelled: 0 };

function OrderDetail() {
  const o = Route.useLoaderData();
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: "you", at: o.date, body: "Order placed. Thanks in advance." },
    { from: o.vendor, at: o.date.replace(/\d\d:\d\d$/, "23:10"), body: "Received, processing now. Delivery details will appear here." },
  ]);
  const [text, setText] = useState("");
  const timeline = [
    ["Order created", o.date], ["Payment received (escrow)", o.status !== "Awaiting Payment" && o.status !== "Cancelled" ? o.date : "-"],
    ["Marked shipped by vendor", ["Shipped", "Finalized", "Disputed"].includes(o.status) ? o.date : "-"],
    ["Finalized", o.status === "Finalized" ? o.date : "-"], ["Auto-finalize deadline", "7 days after shipping"],
  ];
  return (
    <div className="space-y-3">
      <div className="text-[12px] text-muted-foreground"><Link to="/orders">Orders</Link> » <span className="mono">{o.id}</span></div>
      <h1>Order <span className="mono">{o.id}</span> <StatusText s={o.status} /></h1>
      <Panel title="Status"><Steps steps={["Awaiting Payment", "Paid (in escrow)", "Shipped", "Finalized"]} current={stepIdx[o.status] ?? 0} /></Panel>
      <div className="grid gap-3 md:grid-cols-2">
        <Panel title="Details"><table className="w-full text-[12px]"><tbody>
          <tr><td className="py-1 text-muted-foreground">Item</td><td><Link to="/listing/$id" params={{ id: o.listingId }}>{o.qty}x {o.item}</Link></td></tr>
          <tr><td className="py-1 text-muted-foreground">Vendor</td><td><Link to="/vendor/$name" params={{ name: o.vendor }}>{o.vendor}</Link></td></tr>
          <tr><td className="py-1 text-muted-foreground">Amount</td><td><Price usd={o.usd} stacked={false} /></td></tr>
          <tr><td className="py-1 text-muted-foreground">Paid with</td><td>{o.coin}</td></tr>
          <tr><td className="py-1 text-muted-foreground">Escrow address</td><td className="mono break-all text-[11px]">{DEPOSIT_XMR.slice(0, 40)}...</td></tr>
        </tbody></table></Panel>
        <Panel title="Timeline"><table className="tbl"><tbody>{timeline.map(([k, v]) => <tr key={k}><td>{k}</td><td className="mono">{v}</td></tr>)}</tbody></table></Panel>
      </div>
      <Panel title="Messages with vendor">
        <p className="mb-2 text-[11px] text-destructive">Never share personal information. Encrypt sensitive details with the vendor's PGP key.</p>
        <div className="space-y-1">{msgs.map((m, i) => <div key={i} className="border border-border bg-row-alt p-2 text-[12px]"><div className="mb-1 text-[11px] text-muted-foreground"><b className={m.from === "you" ? "text-heading" : "text-primary"}>{m.from}</b> · <span className="mono">{m.at}</span></div><div className="whitespace-pre-wrap">{m.body}</div></div>)}</div>
        <textarea className="inp mt-2 h-20 w-full" value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" />
        <button className="btn btn-primary mt-1" onClick={() => { if (text.trim()) { setMsgs([...msgs, { from: "you", at: new Date().toISOString().slice(0, 16).replace("T", " "), body: text }]); setText(""); } }}>Send</button>
      </Panel>
    </div>
  );
}
