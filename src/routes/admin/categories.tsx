import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/categories")({
  head: () => pageHead("Category management", "Create and edit categories."),
  component: () => <RequireLogin admin><CategoriesPage /></RequireLogin>,
});

type Category = { id: number; slug: string; name: string; enabled: number; sort_order: number };

function CategoriesPage() {
  const { auth } = useStore();
  const [rows, setRows] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [order, setOrder] = useState("0");
  const [message, setMessage] = useState("");

  const load = () => {
    if (!auth) return;
    api<Category[]>("/admin/categories", {}, auth.token)
      .then(setRows)
      .catch((error) => setMessage(error instanceof Error ? error.message : "Could not load categories"));
  };

  useEffect(() => { load(); }, [auth]);

  const save = async () => {
    if (!auth) return;
    try {
      await api<void>("/admin/categories", { method: "POST", body: JSON.stringify({ name, slug, sort_order: Number(order), enabled: true }) }, auth.token);
      setName(""); setSlug(""); setOrder("0");
      setMessage("Category created."); load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save category"); }
  };

  const edit = async (id: number, body: Record<string, unknown>) => {
    if (!auth) return;
    try {
      await api<void>(`/admin/categories/${id}`, { method: "PATCH", body: JSON.stringify(body) }, auth.token);
      setMessage("Category updated."); load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Update failed"); }
  };

  const remove = async (id: number) => {
    if (!auth || !window.confirm("Delete this category?")) return;
    try {
      await api<void>(`/admin/categories/${id}`, { method: "DELETE" }, auth.token);
      setMessage("Category deleted."); load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Delete failed"); }
  };

  return <div className="space-y-3">
    <h1>Categories</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Panel title="All categories">
        <div className="tbl-scroll"><table className="tbl">
          <thead><tr><th>Slug</th><th>Name</th><th>Order</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id}>
            <td className="mono whitespace-nowrap">{row.slug}</td>
            <td className="min-w-[150px]"><input className="inp w-full" defaultValue={row.name} onBlur={(e) => edit(row.id, { name: e.target.value })} /></td>
            <td><input className="inp w-20" type="number" defaultValue={row.sort_order} onBlur={(e) => edit(row.id, { sort_order: Number(e.target.value) })} /></td>
            <td><button className="btn btn-sm" onClick={() => edit(row.id, { enabled: row.enabled ? 0 : 1 })}>{row.enabled ? "Enabled" : "Disabled"}</button></td>
            <td><button className="btn btn-sm btn-danger" onClick={() => remove(row.id)}>Delete</button></td>
          </tr>)}</tbody>
        </table></div>
        {rows.length === 0 && <p className="mt-2 text-[12px] text-muted-foreground">No categories yet.</p>}
      </Panel>
      <Panel title="Create category"><div className="space-y-2">
        <input className="inp w-full" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="inp w-full" placeholder="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <input className="inp w-full" type="number" placeholder="Sort order" value={order} onChange={(e) => setOrder(e.target.value)} />
        <button className="btn btn-primary w-full" onClick={save}>Create category</button>
      </div></Panel>
    </div>
  </div>;
}
