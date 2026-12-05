import { useEffect, useState } from "react";
import { Panel } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { reviewDate, type ApiReview } from "@/lib/reviews";

export function ReviewsPanel({ listingId }: { listingId: string }) {
  const { auth } = useStore();
  const [reviews, setReviews] = useState<ApiReview[]>([]);
  const [rating, setRating] = useState("5");
  const [buyer, setBuyer] = useState("");
  const [comment, setComment] = useState("");
  const [date, setDate] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!auth) return;
    try { setReviews(await api<ApiReview[]>(`/admin/listings/${listingId}/reviews`, {}, auth.token)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not load reviews"); }
  };

  useEffect(() => { void load(); }, [auth, listingId]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    setBusy(true);
    try {
      await api<{ id: number }>(`/admin/listings/${listingId}/reviews`, {
        method: "POST",
        body: JSON.stringify({
          rating: Number(rating),
          buyer_name: buyer,
          comment,
          created_at: date ? `${date} 12:00:00` : undefined,
        }),
      }, auth.token);
      setBuyer(""); setComment(""); setDate(""); setRating("5");
      setMessage("Review added.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not add review"); }
    finally { setBusy(false); }
  };

  const remove = async (id: number) => {
    if (!auth || !window.confirm("Delete this review?")) return;
    try {
      await api<void>(`/admin/reviews/${id}`, { method: "DELETE" }, auth.token);
      setMessage("Review deleted.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not delete review"); }
  };

  return <Panel title={`Reviews (${reviews.length})`}>
    {message && <div className="mb-2 border border-border p-2 text-[12px]">{message}</div>}
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        {reviews.length === 0 ? <p className="text-[12px] text-muted-foreground">No reviews yet. Add the first one on the right.</p> : (
          <div className="tbl-scroll"><table className="tbl">
            <thead><tr><th>Date</th><th>Rating</th><th>Buyer</th><th>Comment</th><th></th></tr></thead>
            <tbody>{reviews.map((review) => <tr key={review.id}>
              <td className="mono whitespace-nowrap">{reviewDate(review.created_at)}</td>
              <td className={review.rating >= 4 ? "text-success" : "text-primary"}>{review.rating}/5</td>
              <td className="mono">{review.buyer}</td>
              <td className="min-w-[200px] break-words">{review.comment}</td>
              <td><button className="btn btn-sm btn-danger" onClick={() => void remove(review.id)}>Delete</button></td>
            </tr>)}</tbody>
          </table></div>
        )}
      </div>
      <form className="space-y-2" onSubmit={add}>
        <label className="block"><span className="lbl">Rating</span>
          <select className="inp w-full" value={rating} onChange={(event) => setRating(event.target.value)}>
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} / 5</option>)}
          </select>
        </label>
        <label className="block"><span className="lbl">Buyer name (optional)</span>
          <input className="inp w-full" value={buyer} onChange={(event) => setBuyer(event.target.value)} placeholder="Anonymous" />
        </label>
        <label className="block"><span className="lbl">Date (optional)</span>
          <input className="inp w-full" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label className="block"><span className="lbl">Comment</span>
          <textarea className="inp h-24 w-full" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What did the buyer say?" required />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Adding…" : "Add review"}</button>
      </form>
    </div>
  </Panel>;
}
