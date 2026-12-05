import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LevelBadge, Panel } from "@/components/market/bits";
import { ListingsTable } from "@/components/market/listings-table";
import { type Listing } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";
import { averageRating, reviewDate, type ApiReview } from "@/lib/reviews";

type Vendor = { name: string; level: number; rating: number; sales: number; trust: number; joined: string; lastSeen: string; online: number | boolean; shipsFrom: string; desc: string; pgp: string };

export const Route = createFileRoute("/vendor/$name")({
  loader: async ({ params }) => {
    try { return await api<Vendor>(`/vendors/${encodeURIComponent(params.name)}`); }
    catch { throw notFound(); }
  },
  head: ({ loaderData }) => loaderData ? pageHead(`Vendor ${loaderData.name}`, `Profile, listings and feedback for ${loaderData.name}.`) : { meta: [{ title: "Vendor | GreyMarket" }, { name: "robots", content: "noindex" }] },
  component: VendorPage,
  notFoundComponent: () => <div className="panel p-4">Vendor not found. <Link to="/">Home</Link></div>,
  errorComponent: () => <div className="panel p-4 text-destructive">Could not load vendor.</div>,
});

function VendorPage() {
  const v = Route.useLoaderData();
  const { auth } = useStore();
  const navigate = useNavigate();
  const [items, setItems] = useState<Listing[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<ApiReview[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(true);
  const [feedbackError, setFeedbackError] = useState("");
  const [pgp, setPgp] = useState(false);
  const [fav, setFav] = useState(false);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api<Listing[]>(`/listings?vendor=${encodeURIComponent(v.name)}`)
      .then(setItems)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load listings"));
  }, [v.name]);

  useEffect(() => {
    let active = true;
    setFeedbackLoading(true);
    setFeedbackError("");
    api<ApiReview[]>(`/reviews?vendor=${encodeURIComponent(v.name)}`)
      .then((items) => { if (active) setFeedback(items); })
      .catch((reason: unknown) => { if (active) setFeedbackError(reason instanceof Error ? reason.message : "Could not load feedback"); })
      .finally(() => { if (active) setFeedbackLoading(false); });
    return () => { active = false; };
  }, [v.name]);

  const average = averageRating(feedback);

  const send = async () => {
    if (!auth) { navigate({ to: "/login" }); return; }
    if (!draft.trim()) return;
    setSending(true);
    try {
      const result = await api<{ id: string }>("/messages", {
        method: "POST",
        body: JSON.stringify({ recipient: v.name, subject: `Message to ${v.name}`, message: draft.trim() }),
      }, auth.token);
      setDraft(""); setComposing(false);
      navigate({ to: "/messages", search: { c: result.id } });
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : "Could not send message");
    } finally { setSending(false); }
  };

  return (
    <div className="space-y-3">
      <div className="panel p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-[18px]">{v.name} <LevelBadge level={v.level} /> {v.online ? <span className="text-[11px] text-success">● online</span> : <span className="text-[11px] text-muted-foreground">last seen {v.lastSeen || "recently"}</span>}</h1>
            <div className="mt-1 flex flex-wrap gap-x-5 text-[12px]">
              <span>Positive: <b className="text-success">{v.rating}%</b></span>
              <span>Total sales: <b className="mono">{Number(v.sales).toLocaleString()}</b></span>
              <span>Trust score: <b className="mono">{v.trust}/100</b></span>
              <span>Joined: <span className="mono">{v.joined}</span></span>
              <span>Ships from: {v.shipsFrom}</span>
            </div>
          </div>
          <div className="flex gap-1">
            <button className="btn btn-primary" onClick={() => setComposing((open) => !open)}>Send Message</button>
            <button className="btn" onClick={() => { setFav(!fav); toast(fav ? "Removed from favorites" : "Vendor added to favorites"); }}>{fav ? "Unfavorite" : "Favorite Vendor"}</button>
          </div>
        </div>
        <p className="mt-2 text-[13px]">{v.desc}</p>
        <button className="mt-2 text-[12px] text-primary hover:underline" onClick={() => setPgp(!pgp)}>[{pgp ? "-" : "+"}] PGP public key</button>
        {pgp && <pre className="mono mt-1 overflow-x-auto border border-border bg-field p-2 text-[11px]">{v.pgp}</pre>}
        {composing && <div className="mt-2 border border-border bg-row-alt p-2">
          <textarea className="inp h-24 w-full" placeholder={`Write a message to ${v.name}...`} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <div className="mt-1 flex gap-1"><button className="btn btn-primary btn-sm" disabled={sending} onClick={() => void send()}>{sending ? "Sending…" : "Send"}</button><button className="btn btn-sm" onClick={() => setComposing(false)}>Cancel</button></div>
        </div>}
      </div>
      {error && <p className="text-destructive">{error}</p>}
      <Panel title={`Listings (${items.length})`}><ListingsTable items={items} /></Panel>
      <Panel title={`Feedback (${feedback.length} most recent)`} right={<span className="text-[11px] normal-case text-muted-foreground">Average {average.toFixed(1)}/5</span>}>
        {feedbackLoading ? <p className="text-[12px] text-muted-foreground">Loading feedback…</p>
          : feedbackError ? <p className="text-[12px] text-destructive">{feedbackError}</p>
          : feedback.length === 0 ? <p className="text-[12px] text-muted-foreground">No feedback yet.</p>
          : <div className="space-y-2">{feedback.map((review) => (
            <div key={review.id} className="border border-border bg-row-alt p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
                <div><b className="mono">{review.buyer}</b> <span className="text-success">{review.rating}/5</span> <span className="text-muted-foreground">on {review.item}</span></div>
                <span className="mono text-[11px] text-muted-foreground">{reviewDate(review.created_at)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-[13px]">{review.comment}</p>
            </div>
          ))}</div>}
      </Panel>
    </div>
  );
}
