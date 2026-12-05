import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

type Dashboard = {
  stats: { listings: number; orders: number; revenue_usd: number };
  listings: { id: string; title: string; price_usd: number; stock: number; status: string; created_at: string }[];
};
type Category = { id: number; name: string };

export const Route = createFileRoute("/dashboard")({
  head: () => pageHead("Vendor dashboard", "Vendor listings and sales."),
  component: () => <RequireLogin vendor><DashboardPage /></RequireLogin>,
});

function DashboardPage() {
  const { auth } = useStore();
  const [data, setData] = useState<Dashboard | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [note, setNote] = useState("");

  const load = () => {
    if (!auth) return;
    api<Dashboard>("/vendor/dashboard", {}, auth.token)
      .then(setData)
      .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not load dashboard"));
  };

  useEffect(() => {
    load();
    if (auth) api<Category[]>("/vendor/categories", {}, auth.token).then(setCategories).catch(() => undefined);
  }, [auth]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    try {
      await api("/admin/listings", {
        method: "POST",
        body: JSON.stringify({ title, category_id: Number(category), price_usd: Number(price), stock: Number(stock), description: "Vendor listing" }),
      }, auth.token);
      setTitle(""); setPrice(""); setStock("");
      setNote("Listing submitted for moderation.");
      load();
    } catch (error) { setNote(error instanceof Error ? error.message : "Could not create listing"); }
  };

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1>Vendor dashboard</h1>
      <span className="tag text-primary">{auth?.user}</span>
    </div>
    {note && <p className="text-[12px] text-primary">{note}</p>}
    <div className="grid gap-2 sm:grid-cols-3">
      <Panel title="Listings"><span className="mono text-lg">{data?.stats.listings ?? 0}</span></Panel>
      <Panel title="Orders"><span className="mono text-lg">{data?.stats.orders ?? 0}</span></Panel>
      <Panel title="Revenue"><span className="mono text-lg">${data?.stats.revenue_usd.toFixed(2) ?? "0.00"}</span></Panel>
    </div>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel title="My listings">
        <div className="tbl-scroll"><table className="tbl">
          <thead><tr><th>Title</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>{data?.listings.map((item) => <tr key={item.id}>
            <td className="min-w-[160px] break-words">{item.title}</td>
            <td className="mono whitespace-nowrap">${item.price_usd.toFixed(2)}</td>
            <td>{item.stock}</td>
            <td><span className="tag">{item.status}</span></td>
          </tr>)}</tbody>
        </table></div>
        {data && data.listings.length === 0 && <p className="mt-2 text-[12px] text-muted-foreground">No listings yet.</p>}
      </Panel>
      <Panel title="Add listing">
        <form className="space-y-2" onSubmit={add}>
          <input className="inp w-full" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <select className="inp w-full" value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">Category</option>
            {categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select>
          <input className="inp w-full" type="number" min="0" step="0.01" placeholder="Price USD" value={price} onChange={(e) => setPrice(e.target.value)} required />
          <input className="inp w-full" type="number" min="0" placeholder="Stock" value={stock} onChange={(e) => setStock(e.target.value)} required />
          <button className="btn btn-primary w-full">Submit listing</button>
        </form>
      </Panel>
    </div>
  </div>;
}
