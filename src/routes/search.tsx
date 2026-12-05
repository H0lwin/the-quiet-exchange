import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { WithSidebar } from "@/components/market/layout";
import { ListingsTable } from "@/components/market/listings-table";
import { Panel } from "@/components/market/bits";
import { catName, categories, getVendor, type Listing } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { pageHead } from "@/lib/head";

type S = { q?: string; cat?: string; sub?: string; sort?: string; page?: number; adv?: number; min?: number; max?: number; from?: string; to?: string; lvl?: number; esc?: string };
const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : undefined);
const num = (v: unknown) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) ? n : undefined; };

export const Route = createFileRoute("/search")({
  validateSearch: (r: Record<string, unknown>): S => {
    const o: S = {};
    const q = str(r["q"]); if (q) o.q = q;
    const cat = str(r["cat"]); if (cat) o.cat = cat;
    const sub = str(r["sub"]); if (sub) o.sub = sub;
    const sort = str(r["sort"]); if (sort) o.sort = sort;
    const page = num(r["page"]); if (page) o.page = page;
    const adv = num(r["adv"]); if (adv) o.adv = adv;
    const min = num(r["min"]); if (min !== undefined) o.min = min;
    const max = num(r["max"]); if (max !== undefined) o.max = max;
    const from = str(r["from"]); if (from) o.from = from;
    const to = str(r["to"]); if (to) o.to = to;
    const lvl = num(r["lvl"]); if (lvl) o.lvl = lvl;
    const esc = str(r["esc"]); if (esc) o.esc = esc;
    return o;
  },
  head: () => pageHead("Search", "Browse and filter marketplace listings."),
  component: SearchPage,
});

const sorts = [["new", "Newest"], ["plh", "Price low-high"], ["phl", "Price high-low"], ["rated", "Best rated"], ["sold", "Most sold"]] as const;
const PER = 15;

function SearchPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const [remoteListings, setRemoteListings] = useState<Listing[]>([]);
  const [loadError, setLoadError] = useState("");
  const [vendorLevels, setVendorLevels] = useState<Record<string, number>>({});
  useEffect(() => { const params = new URLSearchParams(); if (s.q) params.set("q", s.q); if (s.cat) params.set("category", s.cat); api<Listing[]>(`/listings${params.size ? `?${params}` : ""}`).then(setRemoteListings).catch((e: unknown) => setLoadError(e instanceof Error ? e.message : "Could not load listings")); }, [s.q, s.cat]);
  useEffect(() => { api<{ name: string; level: number }[]>("/vendors").then((items) => setVendorLevels(Object.fromEntries(items.map((item) => [item.name, item.level])))).catch(() => undefined); }, []);
  let items = remoteListings.filter((l) =>
    (!s.q || true) &&
    (!s.cat || l.cat === s.cat) && (!s.sub || l.sub === s.sub) &&
    (s.min === undefined || l.price >= s.min) && (s.max === undefined || l.price <= s.max) &&
    (!s.from || l.from === s.from) && (!s.to || l.to.includes(s.to) || l.to === "Worldwide") &&
    (!s.lvl || (vendorLevels[l.vendor] ?? getVendor(l.vendor)?.level ?? 0) >= s.lvl) &&
    (!s.esc || (s.esc === "escrow" ? l.escrow : l.fe)));
  const sort = s.sort ?? "new";
  items = [...items].sort((a, b) => sort === "plh" ? a.price - b.price : sort === "phl" ? b.price - a.price : sort === "rated" ? b.rating - a.rating : sort === "sold" ? b.sold - a.sold : b.posted.localeCompare(a.posted));
  const pages = Math.max(1, Math.ceil(items.length / PER));
  const page = Math.min(Math.max(1, s.page ?? 1), pages);
  const shown = items.slice((page - 1) * PER, page * PER);
  const cat = categories.find((c) => c.slug === s.cat);
  const sub = cat?.subs.find((x) => x.slug === s.sub);

  const [f, setF] = useState({ min: s.min?.toString() ?? "", max: s.max?.toString() ?? "", from: s.from ?? "", to: s.to ?? "", lvl: s.lvl?.toString() ?? "", esc: s.esc ?? "" });
  const apply = () => navigate({ to: ".", search: (p) => {
    const n = { ...p, page: 1 } as S;
    delete n.min; delete n.max; delete n.from; delete n.to; delete n.lvl; delete n.esc;
    if (f.min) n.min = Number(f.min); if (f.max) n.max = Number(f.max);
    if (f.from) n.from = f.from; if (f.to) n.to = f.to; if (f.lvl) n.lvl = Number(f.lvl); if (f.esc) n.esc = f.esc;
    return n;
  } });

  return (
    <WithSidebar>
      <div className="mb-2 text-[12px] text-muted-foreground">
        <Link to="/">Home</Link> » <Link to="/search">Listings</Link>
        {cat && <> » <Link to="/search" search={{ cat: cat.slug }}>{catName(cat.slug)}</Link></>}
        {sub && <> » {sub.name}</>}
        {s.q && <> » results for "<span className="text-heading">{s.q}</span>"</>}
      </div>
      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="w-full shrink-0 lg:w-[190px]">
          <Panel title={s.adv ? "Advanced Search" : "Filters"}>
            <div className="space-y-2 text-[12px]">
              <div><span className="lbl">Price (USD)</span>
                <div className="flex gap-1"><input className="inp w-full" placeholder="min" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} aria-label="Min price" /><input className="inp w-full" placeholder="max" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} aria-label="Max price" /></div></div>
              <div><span className="lbl">Ships from</span>
                <select className="inp w-full" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="Ships from"><option value="">Any</option>{["Worldwide", "EU", "US", "UK", "CA", "AU"].map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><span className="lbl">Ships to</span>
                <select className="inp w-full" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="Ships to"><option value="">Any</option>{["EU", "US", "UK"].map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><span className="lbl">Vendor level (min)</span>
                <select className="inp w-full" value={f.lvl} onChange={(e) => setF({ ...f, lvl: e.target.value })} aria-label="Vendor level"><option value="">Any</option>{[1, 2, 3, 4, 5].map((x) => <option key={x} value={x}>Lv.{x}+</option>)}</select></div>
              <div><span className="lbl">Payment</span>
                {[["", "Any"], ["escrow", "Escrow only"], ["fe", "Finalize early allowed"]].map(([v, t]) => (
                  <label key={v} className="flex items-center gap-1"><input type="radio" name="esc" checked={f.esc === v} onChange={() => setF({ ...f, esc: v! })} /> {t}</label>
                ))}</div>
              <div className="flex gap-1"><button className="btn btn-primary" onClick={apply}>Apply</button><Link to="/search" className="btn">Reset</Link></div>
            </div>
          </Panel>
        </div>
        <div className="min-w-0 flex-1">
          {loadError && <p className="mb-2 text-destructive">{loadError}</p>}
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 border border-border bg-panel px-2 py-1 text-[12px]">
            <div>Sort: {sorts.map(([k, t], i) => (
              <span key={k}>{i > 0 && " | "}{sort === k ? <b className="text-heading">{t}</b> : <Link to="." search={(p) => ({ ...p, sort: k, page: 1 })}>{t}</Link>}</span>
            ))}</div>
            <span className="text-muted-foreground">{items.length} results · page {page}/{pages}</span>
          </div>
          <ListingsTable items={shown} />
          <div className="mt-2 text-center text-[12px]">
            Pages:{" "}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <span key={n} className="mx-1">{n === page ? <b className="text-heading">[{n}]</b> : <Link to="." search={(p) => ({ ...p, page: n })}>{n}</Link>}</span>
            ))}
          </div>
        </div>
      </div>
    </WithSidebar>
  );
}
