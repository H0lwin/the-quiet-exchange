import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { LevelBadge, Panel } from "@/components/market/bits";
import { ListingsTable } from "@/components/market/listings-table";
import { getVendor, listings, reviewsFor, vendors } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/vendor/$name")({
  loader: ({ params }) => { const v = getVendor(params.name); if (!v) throw notFound(); return v; },
  head: ({ loaderData }) => loaderData ? pageHead(`Vendor ${loaderData.name}`, `Profile, listings and feedback for ${loaderData.name}.`) : { meta: [{ title: "Vendor | GreyMarket" }, { name: "robots", content: "noindex" }] },
  component: VendorPage,
  notFoundComponent: () => <div className="panel p-4">Vendor not found. <Link to="/">Home</Link></div>,
  errorComponent: () => <div className="panel p-4 text-destructive">Could not load vendor.</div>,
});

function VendorPage() {
  const v = Route.useLoaderData();
  const [pgp, setPgp] = useState(false);
  const [fav, setFav] = useState(false);
  const idx = vendors.findIndex((x) => x.name === v.name);
  const items = listings.filter((l) => l.vendor === v.name);
  const fb = reviewsFor(idx, 12);
  return (
    <div className="space-y-3">
      <div className="panel p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-[18px]">{v.name} <LevelBadge level={v.level} /> {v.online ? <span className="text-[11px] text-success">● online</span> : <span className="text-[11px] text-muted-foreground">last seen {v.lastSeen}</span>}</h1>
            <div className="mt-1 flex flex-wrap gap-x-5 text-[12px]">
              <span>Positive: <b className="text-success">{v.rating}%</b></span>
              <span>Total sales: <b className="mono">{v.sales.toLocaleString()}</b></span>
              <span>Trust score: <b className="mono">{v.trust}/100</b></span>
              <span>Joined: <span className="mono">{v.joined}</span></span>
              <span>Ships from: {v.shipsFrom}</span>
            </div>
          </div>
          <div className="flex gap-1">
            <Link to="/messages" className="btn btn-primary">Send Message</Link>
            <button className="btn" onClick={() => { setFav(!fav); toast(fav ? "Removed from favorites" : "Vendor added to favorites"); }}>{fav ? "Unfavorite" : "Favorite Vendor"}</button>
          </div>
        </div>
        <p className="mt-2 text-[13px]">{v.desc}</p>
        <button className="mt-2 text-[12px] text-primary hover:underline" onClick={() => setPgp(!pgp)}>[{pgp ? "-" : "+"}] PGP public key</button>
        {pgp && <pre className="mono mt-1 overflow-x-auto border border-border bg-field p-2 text-[11px]">{v.pgp}</pre>}
      </div>
      <Panel title={`Listings (${items.length})`}><ListingsTable items={items} /></Panel>
      <Panel title={`Feedback (${fb.length} most recent)`}>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Date</th><th>Rating</th><th>Item</th><th>Comment</th><th>Buyer</th></tr></thead>
          <tbody>{fb.map((r, i) => <tr key={i}><td className="mono whitespace-nowrap">{r.date}</td><td className={r.rating >= 4 ? "text-success" : "text-primary"}>{r.rating}/5</td><td>{r.item}</td><td>{r.comment}</td><td className="mono">{r.buyer}</td></tr>)}</tbody></table></div>
      </Panel>
    </div>
  );
}
