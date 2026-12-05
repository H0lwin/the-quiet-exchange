import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LevelBadge, Panel, Price, Thumb, VendorLink } from "@/components/market/bits";
import { catName, getVendor } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { shippingOptions, useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";
import { averageRating, ratingBuckets, reviewDate, type ApiReview } from "@/lib/reviews";

export const Route = createFileRoute("/listing/$id")({
  loader: async ({ params }) => {
    try { return await api<import("@/lib/mock-data").Listing>(`/listings/${params.id}`); }
    catch { throw notFound(); }
  },
  head: ({ loaderData }) => loaderData ? pageHead(loaderData.title, `${loaderData.title} by ${loaderData.vendor}.`) : { meta: [{ title: "Listing | GreyMarket" }, { name: "robots", content: "noindex" }] },
  component: ListingPage,
  notFoundComponent: () => <div className="panel p-4">Listing not found. <Link to="/search">Back to listings</Link></div>,
  errorComponent: () => <div className="panel p-4 text-destructive">Could not load listing.</div>,
});

const tabs = ["Description", "Shipping & Refund Policy", "Reviews", "Vendor info"] as const;

function ListingPage() {
  const l = Route.useLoaderData();
  const fallback = getVendor(l.vendor);
  const v = l.vendorProfile ?? {
    level: fallback?.level ?? 0, rating: fallback?.rating ?? l.rating, sales: fallback?.sales ?? l.sold,
    joined: fallback?.joined ?? l.posted, online: fallback?.online ?? false, lastSeen: fallback?.lastSeen ?? "recently",
    desc: fallback?.desc ?? "", pgp: fallback?.pgp ?? "", shipsFrom: fallback?.shipsFrom ?? l.from,
  };
  const { addToCart } = useStore();
  const navigate = useNavigate();
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [ship, setShip] = useState("instant");
  const [coin, setCoin] = useState<"BTC" | "XMR" | "USDT" | "TRX">("XMR");
  const [tab, setTab] = useState<(typeof tabs)[number]>("Description");
  const [reviews, setReviews] = useState<ApiReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  useEffect(() => {
    let active = true;
    setReviewsLoading(true);
    setReviewsError("");
    api<ApiReview[]>(`/listings/${encodeURIComponent(l.id)}/reviews`)
      .then((items) => { if (active) setReviews(items); })
      .catch((reason: unknown) => { if (active) setReviewsError(reason instanceof Error ? reason.message : "Could not load reviews"); })
      .finally(() => { if (active) setReviewsLoading(false); });
    return () => { active = false; };
  }, [l.id]);
  const average = averageRating(reviews);
  const buckets = ratingBuckets(reviews);
  const shipUsd = shippingOptions.find((s) => s.id === ship)?.usd ?? 0;
  const add = () => { addToCart({ listingId: l.id, qty, shipping: ship, coin }); };

  return (
    <div>
      <div className="mb-2 text-[12px] text-muted-foreground">
        <Link to="/">Home</Link> » <Link to="/search" search={{ cat: l.cat }}>{catName(l.cat)}</Link> » <span className="mono">{l.id}</span>
      </div>
      <h1 className="mb-2">{l.title}</h1>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[340px_minmax(0,1fr)_240px] md:items-start">
        <div className="min-w-0">
          {l.images?.length
            ? <img src={l.images[Math.min(img, l.images.length - 1)]!.url} alt={l.title} className="h-[240px] w-full border border-border bg-field object-contain sm:h-[320px]" />
            : <div className="flex h-[240px] w-full items-center justify-center border border-border bg-field mono text-muted-foreground sm:h-[320px]">[ image {img + 1}/4 · {l.id} ]</div>}
          <div className="mt-1 flex flex-wrap gap-1">
            {(l.images?.length ? l.images.map((_, i) => i) : [0, 1, 2, 3]).map((i) => <button key={i} onClick={() => setImg(i)} className={i === img ? "outline outline-1 outline-primary" : ""} aria-label={`Image ${i + 1}`}>{l.images?.[i] ? <img src={l.images[i]!.url} alt="" className="h-14 w-14 border border-border object-cover" /> : <Thumb id={`${l.id}${i}`} size={56} />}</button>)}
          </div>
        </div>
        <Panel title="Purchase">
          <table className="w-full text-[12px]"><tbody>
            <tr><td className="w-[92px] py-1 text-muted-foreground sm:w-[120px]">Price</td><td><Price usd={l.price} /></td></tr>
            <tr><td className="py-1 text-muted-foreground">Stock</td><td>{l.stock > 0 ? <span className="text-success">{l.stock} available</span> : <span className="text-destructive">Out of stock</span>}</td></tr>
            <tr><td className="py-1 text-muted-foreground">Sold</td><td className="mono">{l.sold}</td></tr>
            <tr><td className="py-1 text-muted-foreground">Ships</td><td>{l.from} → {l.to}</td></tr>
            <tr><td className="py-1 text-muted-foreground">Payment type</td><td>{l.escrow ? "Escrow" : "No escrow"}{l.fe ? " / Finalize early allowed" : ""}</td></tr>
            <tr><td className="py-1 text-muted-foreground">Quantity</td><td><input type="number" min={1} max={l.stock || 1} className="inp w-20" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} aria-label="Quantity" /></td></tr>
            <tr><td className="py-1 text-muted-foreground">Shipping</td><td><select className="inp w-full max-w-[280px]" value={ship} onChange={(e) => setShip(e.target.value)} aria-label="Shipping option">{shippingOptions.map((s) => <option key={s.id} value={s.id}>{s.label} (+${s.usd.toFixed(2)})</option>)}</select></td></tr>
            <tr><td className="py-1 text-muted-foreground">Pay with</td><td className="flex flex-wrap gap-x-3 gap-y-1">{(["BTC", "XMR", "USDT", "TRX"] as const).map((c) => <label key={c}><input type="radio" checked={coin === c} onChange={() => setCoin(c)} /> {c}</label>)}</td></tr>
            <tr><td className="py-1 text-muted-foreground">Total</td><td><Price usd={l.price * qty + shipUsd} stacked={false} /></td></tr>
          </tbody></table>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn" disabled={l.stock === 0} onClick={() => { add(); toast("Added to cart"); }}>Add to Cart</button>
            <button className="btn btn-primary" disabled={l.stock === 0} onClick={() => { add(); navigate({ to: "/checkout" }); }}>Buy Now</button>
          </div>
        </Panel>
        <Panel title="Vendor" className="md:col-span-2 xl:col-span-1">
          <div className="text-[12px] leading-6">
            <div><Link to="/vendor/$name" params={{ name: l.vendor }} className="font-bold">{l.vendor}</Link> <LevelBadge level={v.level} /></div>
            <div>Rating: <span className="text-success">{v.rating}%</span></div>
            <div>Completed orders: <span className="mono">{v.sales.toLocaleString()}</span></div>
            <div>Member since: <span className="mono">{v.joined}</span></div>
            <div>Last seen: {v.online ? <span className="text-success">{v.lastSeen}</span> : v.lastSeen}</div>
            <Link to="/messages" className="btn btn-sm mt-1">Message vendor</Link>
          </div>
        </Panel>
      </div>
      <div className="mt-3 flex overflow-x-auto border-b border-border text-[12px]">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`-mb-px whitespace-nowrap border border-border px-3 py-1 ${tab === t ? "border-b-background bg-background font-bold text-heading" : "bg-panel hover:bg-accent"}`}>{t}{t === "Reviews" ? ` (${reviews.length})` : ""}</button>)}
      </div>
      <div className="border border-t-0 border-border p-3 text-[13px]">
        {tab === "Description" && <p className="whitespace-pre-line break-words">{l.desc}</p>}
        {tab === "Shipping & Refund Policy" && <div className="space-y-2"><p>Digital items are delivered via the order page. Delivery time is stated per shipping option.</p><p>Refunds are only granted if the item is not delivered or does not match the description. Open a dispute before the auto-finalize timer (7 days) runs out. Finalized orders cannot be refunded.</p></div>}
        {tab === "Reviews" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[170px_minmax(0,1fr)]">
              <div className="border border-border bg-row-alt p-3 text-center">
                <div className="mono text-3xl text-primary">{average.toFixed(1)}</div>
                <div className="text-[11px] text-muted-foreground">{reviews.length} review{reviews.length === 1 ? "" : "s"}</div>
                <div className="text-primary" aria-label={`${average.toFixed(1)} out of 5`}>{"★".repeat(Math.round(average))}{"☆".repeat(5 - Math.round(average))}</div>
              </div>
              <div className="space-y-1">
                {buckets.map((bucket) => (
                  <div key={bucket.rating} className="flex items-center gap-2 text-[11px]">
                    <span className="w-7 shrink-0">{bucket.rating}★</span>
                    <div className="h-2 min-w-0 flex-1 bg-field"><div className="h-2 bg-primary" style={{ width: `${bucket.percent}%` }} /></div>
                    <span className="mono w-7 text-right">{bucket.count}</span>
                  </div>
                ))}
              </div>
            </div>
            {reviewsLoading ? <p className="text-muted-foreground">Loading reviews…</p>
              : reviewsError ? <p className="text-destructive">{reviewsError}</p>
              : reviews.length === 0 ? <p className="text-muted-foreground">No reviews yet.</p>
              : <div className="space-y-2">{reviews.map((review) => (
                <div key={review.id} className="border border-border bg-row-alt p-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div><b className="mono">{review.buyer}</b> <span className="text-success">{review.rating}/5</span></div>
                    <span className="mono text-[11px] text-muted-foreground">{reviewDate(review.created_at)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words">{review.comment}</p>
                </div>
              ))}</div>}
          </div>
        )}
        {tab === "Vendor info" && <div><p className="mb-2 break-words">{v.desc}</p><Link to="/vendor/$name" params={{ name: l.vendor }}>View full vendor profile »</Link></div>}
      </div>
      <div className="mt-2 text-[11px] text-muted-foreground">Listed by <VendorLink name={l.vendor} /> on <span className="mono">{l.posted}</span></div>
    </div>
  );
}
