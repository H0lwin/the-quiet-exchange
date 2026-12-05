import { useEffect, useState } from "react";
import { Panel, StatusText } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { applyAccent, DEFAULT_ACCENT, normalizeHex } from "@/lib/theme";

type AdminUser = { id: number; username: string; role: string; created_at: string };
type AdminOrder = { id: string; status: string; total_usd: number; created_at: string; buyer: string; items: { listing_id: string; title: string; quantity: number; unit_price: number }[] };
type AdminTicket = { id: string; subject: string; status: string; updated_at: string };
type AdminTicketDetail = { id: string; subject: string; status: string; messages: { sender: string; body: string; created_at: string }[] };
type Transaction = { id: string; username: string; type: string; coin: string; amount: number; status: string; created_at: string };
type Broadcast = { id: string; subject: string; message: string; sent_at: string; recipient: string | null };
type Settings = Record<string, string>;

export function UsersSection() {
  const { auth } = useStore();
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [draft, setDraft] = useState({ username: "", password: "", role: "buyer" });
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!auth) return;
    try { setRows(await api<AdminUser[]>("/admin/users", {}, auth.token)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not load users"); }
  };

  useEffect(() => { void load(); }, [auth]);

  const create = async () => {
    if (!auth) return;
    try {
      await api<void>("/admin/users", { method: "POST", body: JSON.stringify(draft) }, auth.token);
      setDraft({ username: "", password: "", role: "buyer" });
      setMessage("User created.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not create user"); }
  };

  const setRole = async (id: number, role: string) => {
    if (!auth) return;
    try {
      await api<void>(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify({ role }) }, auth.token);
      setMessage("Role updated.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update role"); }
  };

  const remove = async (id: number) => {
    if (!auth || !window.confirm("Delete this user and related records?")) return;
    try {
      await api<void>(`/admin/users/${id}`, { method: "DELETE" }, auth.token);
      setMessage("User deleted.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not delete user"); }
  };

  return <div className="space-y-3">
    <h1>Users</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <div className="grid gap-3 xl:grid-cols-[1fr_300px]">
      <Panel title="Users"><div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>ID</th><th>Username</th><th>Role</th><th>Created</th><th>Actions</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td className="mono">{row.id}</td>
          <td>{row.username}</td>
          <td><select className="inp py-1" value={row.role} onChange={(e) => void setRole(row.id, e.target.value)}>
            <option>buyer</option><option>vendor</option><option>admin</option>
          </select></td>
          <td className="mono">{row.created_at}</td>
          <td><button className="btn btn-sm btn-danger" onClick={() => void remove(row.id)}>Delete</button></td>
        </tr>)}</tbody>
      </table></div></Panel>
      <Panel title="Create user"><div className="space-y-2">
        <input className="inp w-full" placeholder="Username" value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} />
        <input className="inp w-full" type="password" placeholder="Password (4+ chars)" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} />
        <select className="inp w-full" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
          <option>buyer</option><option>vendor</option><option>admin</option>
        </select>
        <button className="btn btn-primary w-full" onClick={() => void create()}>Create user</button>
      </div></Panel>
    </div>
  </div>;
}

export function OrdersSection() {
  const { auth } = useStore();
  const [rows, setRows] = useState<AdminOrder[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!auth) return;
    try { setRows(await api<AdminOrder[]>("/admin/orders", {}, auth.token)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not load orders"); }
  };

  useEffect(() => { void load(); }, [auth]);

  const confirm = async (id: string, action: "confirmed" | "failed") => {
    if (!auth) return;
    try {
      await api<void>(`/admin/orders/${id}/payment`, { method: "PATCH", body: JSON.stringify({ action }) }, auth.token);
      setMessage(action === "confirmed" ? "Payment confirmed." : "Payment rejected.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update payment"); }
  };

  return <div className="space-y-3">
    <h1>Orders</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <Panel title={`Order queue (${rows.length})`}><div className="overflow-x-auto"><table className="tbl">
      <thead><tr><th>Order</th><th>Buyer</th><th>Items</th><th>Total</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        <td className="mono">{row.id}</td>
        <td>{row.buyer}</td>
        <td className="min-w-[160px]">{row.items.map((item) => `${item.quantity}x ${item.title}`).join(", ") || "—"}</td>
        <td className="mono">${Number(row.total_usd).toFixed(2)}</td>
        <td><StatusText s={row.status} /></td>
        <td className="mono">{row.created_at}</td>
        <td className="whitespace-nowrap space-x-1">
          {row.status === "awaiting_payment_confirmation" && <>
            <button className="btn btn-sm btn-primary" onClick={() => void confirm(row.id, "confirmed")}>Confirm payment</button>
            <button className="btn btn-sm btn-danger" onClick={() => void confirm(row.id, "failed")}>Reject</button>
          </>}
        </td>
      </tr>)}</tbody>
    </table></div>{rows.length === 0 && <p className="text-[12px] text-muted-foreground">No orders yet.</p>}</Panel>
  </div>;
}

export function SupportSection() {
  const { auth } = useStore();
  const [tickets, setTickets] = useState<AdminTicket[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<AdminTicketDetail | null>(null);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!auth) return;
    try {
      const items = await api<AdminTicket[]>("/tickets", {}, auth.token);
      setTickets(items);
      setSelected((current) => current || items[0]?.id || "");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load tickets"); }
  };

  useEffect(() => { void load(); }, [auth]);
  useEffect(() => {
    if (auth && selected) api<AdminTicketDetail>(`/tickets/${selected}`, {}, auth.token).then(setDetail).catch(() => setDetail(null));
  }, [auth, selected]);

  const send = async () => {
    if (!auth || !selected || !reply.trim()) return;
    try {
      await api<void>(`/tickets/${selected}/messages`, { method: "POST", body: JSON.stringify({ body: reply }) }, auth.token);
      setReply(""); setDetail(await api<AdminTicketDetail>(`/tickets/${selected}`, {}, auth.token)); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not send reply"); }
  };

  return <div className="space-y-3">
    <h1>Support tickets</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <div className="grid gap-3 lg:grid-cols-[1fr_1fr]">
      <Panel title={`All tickets (${tickets.length})`} className="min-w-0"><div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>ID</th><th>Subject</th><th>Status</th><th>Updated</th></tr></thead>
        <tbody>{tickets.map((ticket) => <tr key={ticket.id} onClick={() => setSelected(ticket.id)} className={`cursor-pointer hover:bg-accent ${selected === ticket.id ? "bg-accent" : ""}`}>
          <td className="mono">{ticket.id}</td><td>{ticket.subject}</td><td><StatusText s={ticket.status} /></td><td className="mono">{ticket.updated_at}</td>
        </tr>)}</tbody>
      </table></div>{tickets.length === 0 && <p className="text-[12px] text-muted-foreground">No tickets yet.</p>}</Panel>
      <Panel title={detail ? `Ticket ${detail.id} — ${detail.subject}` : "Ticket detail"} className="min-w-0">
        {detail ? <>
          <div className="space-y-1">{detail.messages.map((item, index) => <div key={index} className="border border-border bg-row-alt p-2 text-[12px]">
            <b>{item.sender}</b> · <span className="mono text-[11px]">{item.created_at}</span>
            <div className="mt-1 whitespace-pre-wrap break-words">{item.body}</div>
          </div>)}</div>
          <textarea className="inp mt-2 h-24 w-full" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply to the customer..." />
          <button className="btn btn-primary mt-1" onClick={() => void send()}>Send reply</button>
        </> : <p className="text-[12px] text-muted-foreground">Select a ticket to view its thread.</p>}
      </Panel>
    </div>
  </div>;
}

export function TransactionsSection() {
  const { auth } = useStore();
  const [rows, setRows] = useState<Transaction[]>([]);
  const [message, setMessage] = useState("");

  const load = async () => {
    if (!auth) return;
    try { setRows(await api<Transaction[]>("/admin/wallets/transactions", {}, auth.token)); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not load transactions"); }
  };

  useEffect(() => { void load(); }, [auth]);

  const update = async (id: string, status: string) => {
    if (!auth) return;
    try {
      await api<void>(`/admin/wallets/transactions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }, auth.token);
      setMessage("Transaction updated.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update transaction"); }
  };

  return <div className="space-y-3">
    <h1>Transactions</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <Panel title="Transaction queue"><div className="overflow-x-auto"><table className="tbl">
      <thead><tr><th>ID</th><th>User</th><th>Type</th><th>Coin</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}>
        <td className="mono">{row.id}</td>
        <td>{row.username}</td>
        <td>{row.type}</td>
        <td className="mono">{row.coin}</td>
        <td className="mono">{row.amount}</td>
        <td><select className="inp py-1" value={row.status} onChange={(e) => void update(row.id, e.target.value)}>
          <option>pending</option><option>approved</option><option>rejected</option><option>sent</option><option>confirmed</option>
        </select></td>
      </tr>)}</tbody>
    </table></div></Panel>
  </div>;
}

export function BroadcastSection() {
  const { auth } = useStore();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [history, setHistory] = useState<Broadcast[]>([]);
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!auth) return;
    let active = true;
    void Promise.all([
      api<AdminUser[]>("/admin/users", {}, auth.token),
      api<Broadcast[]>("/admin/broadcasts", {}, auth.token),
    ]).then(([nextUsers, nextHistory]) => {
      if (!active) return;
      setUsers(nextUsers);
      setHistory(nextHistory);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [auth]);

  const send = async () => {
    if (!auth) return;
    try {
      const result = await api<{ sent: number }>("/admin/broadcast", {
        method: "POST",
        body: JSON.stringify({ subject, message, recipient_username: recipient }),
      }, auth.token);
      setNotice(`Sent to ${result.sent} recipient(s).`);
      setSubject(""); setMessage(""); setRecipient("");
      setHistory(await api<Broadcast[]>("/admin/broadcasts", {}, auth.token));
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not send broadcast"); }
  };

  return <div className="space-y-3">
    <h1>Broadcast</h1>
    <div className="grid gap-3 lg:grid-cols-[360px_1fr]">
      <Panel title="Send broadcast"><div className="space-y-2">
        <input className="inp w-full" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <select className="inp w-full" value={recipient} onChange={(e) => setRecipient(e.target.value)}>
          <option value="">All users</option>
          {users.map((user) => <option key={user.id} value={user.username}>{user.username} ({user.role})</option>)}
        </select>
        <textarea className="inp h-32 w-full" placeholder="Message" value={message} onChange={(e) => setMessage(e.target.value)} />
        <button className="btn btn-primary w-full" onClick={() => void send()}>Send broadcast</button>
        {notice && <p className="text-[12px]">{notice}</p>}
      </div></Panel>
      <Panel title="Broadcast history"><div className="space-y-2">
        {history.map((item) => <div key={item.id} className="border border-border p-2">
          <div className="flex flex-wrap justify-between gap-2"><b className="break-words">{item.subject}</b><span className="mono text-[10px] text-muted-foreground">{item.sent_at}</span></div>
          <div className="text-[11px] text-primary">{item.recipient ? `To: ${item.recipient}` : "To: All users"}</div>
          <p className="mt-1 whitespace-pre-wrap break-words text-[12px]">{item.message}</p>
        </div>)}
        {history.length === 0 && <p className="text-[12px] text-muted-foreground">No broadcasts sent yet.</p>}
      </div></Panel>
    </div>
  </div>;
}

export function ContentSection() {
  const { auth } = useStore();
  const [slug, setSlug] = useState("rules");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api<{ title: string; content: string }>(`/content/${slug}`).then((page) => {
      if (!active) return;
      setTitle(page.title);
      setContent(page.content);
    }).catch(() => { if (active) setMessage("Page not found"); });
    return () => { active = false; };
  }, [slug]);

  const save = async () => {
    if (!auth) return;
    try {
      await api<void>(`/admin/content/${slug}`, { method: "PUT", body: JSON.stringify({ title, content }) }, auth.token);
      setMessage("Content saved.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed"); }
  };

  return <div className="space-y-3">
    <h1>Content</h1>
    <Panel title="Editable content"><div className="grid gap-2 lg:grid-cols-[180px_1fr]">
      <div>
        <label className="lbl">Page</label>
        <select className="inp w-full" value={slug} onChange={(e) => setSlug(e.target.value)}>
          {["rules", "faq", "mirrors", "canary", "pgp"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <div className="space-y-2">
        <input className="inp w-full" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="inp h-48 w-full" value={content} onChange={(e) => setContent(e.target.value)} />
        <button className="btn btn-primary" onClick={() => void save()}>Save content</button>
        {message && <span className="ml-2 text-[12px]">{message}</span>}
      </div>
    </div></Panel>
  </div>;
}

export function BrandingSection() {
  const { auth } = useStore();
  const [draft, setDraft] = useState<Settings>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!auth) return;
    let active = true;
    api<Settings>("/admin/settings", {}, auth.token).then((settings) => {
      if (active) setDraft(settings);
    }).catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Could not load settings"); });
    return () => { active = false; };
  }, [auth]);

  const text = (key: string, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const accent = normalizeHex(draft["accent_color"]) ?? DEFAULT_ACCENT;

  const setAccent = (value: string) => {
    setDraft((current) => ({ ...current, accent_color: value }));
    if (normalizeHex(value)) applyAccent(value);
  };

  const save = async () => {
    if (!auth) return;
    setBusy(true);
    try {
      await api<void>("/admin/settings", { method: "PUT", body: JSON.stringify(draft) }, auth.token);
      const savedAccent = normalizeHex(draft["accent_color"]) ?? DEFAULT_ACCENT;
      applyAccent(savedAccent);
      window.dispatchEvent(new CustomEvent("grey:accent", { detail: savedAccent }));
      setMessage("Site settings updated.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed"); }
    finally { setBusy(false); }
  };

  const resetAccent = async () => {
    if (!auth) return;
    setBusy(true);
    try {
      await api<void>("/admin/settings", { method: "PUT", body: JSON.stringify({ accent_color: DEFAULT_ACCENT }) }, auth.token);
      setDraft((current) => ({ ...current, accent_color: DEFAULT_ACCENT }));
      applyAccent(DEFAULT_ACCENT);
      window.dispatchEvent(new CustomEvent("grey:accent", { detail: DEFAULT_ACCENT }));
      setMessage("Accent colour reset to the default orange.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Reset failed"); }
    finally { setBusy(false); }
  };

  return <div className="space-y-3">
    <h1>Settings & branding</h1>
    {message && <div className="border border-border p-2 text-[12px]">{message}</div>}
    <Panel title="Site branding" className="max-w-3xl"><div className="grid gap-3 sm:grid-cols-2">
      <label className="block"><span className="lbl">Site name</span><input className="inp w-full" value={draft["site_name"] ?? ""} onChange={(e) => text("site_name", e.target.value)} /></label>
      <label className="block"><span className="lbl">Logo URL or emoji</span><input className="inp w-full" value={draft["site_logo"] ?? ""} onChange={(e) => text("site_logo", e.target.value)} /></label>
      <label className="block"><span className="lbl">Tagline</span><input className="inp w-full" value={draft["site_tagline"] ?? ""} onChange={(e) => text("site_tagline", e.target.value)} /></label>
      <label className="block"><span className="lbl">Footer text</span><input className="inp w-full" value={draft["footer_text"] ?? ""} onChange={(e) => text("footer_text", e.target.value)} /></label>
    </div></Panel>

    <Panel title="Accent colour" className="max-w-3xl">
      <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div>
          <span className="lbl">Colour picker</span>
          <input type="color" aria-label="Accent colour" className="h-10 w-full cursor-pointer border border-border bg-field p-1" value={accent} onChange={(e) => setAccent(e.target.value)} />
        </div>
        <div className="space-y-2">
          <label className="block"><span className="lbl">Hex value</span><input className="inp w-full font-mono" value={draft["accent_color"] ?? DEFAULT_ACCENT} onChange={(e) => setAccent(e.target.value)} placeholder="#d98a2e" /></label>
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="inline-block h-4 w-10 border border-border" style={{ background: accent }} />
            <span className="text-muted-foreground">Preview applies instantly across the whole site.</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn" disabled={busy} onClick={() => void resetAccent()}>Reset to default orange</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save settings"}</button>
      </div>
    </Panel>

    <Panel title="Market statistics" className="max-w-3xl">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="lbl">Data source</span>
          <select className="inp w-full" value={draft["stats_mode"] ?? "simulated"} onChange={(e) => text("stats_mode", e.target.value)}>
            <option value="simulated">Simulated — formula-driven, always moving</option>
            <option value="real">Real — database values only</option>
          </select>
        </label>
        <label className="block"><span className="lbl">Uptime source</span>
          <select className="inp w-full" value={draft["uptime_mode"] ?? "real"} onChange={(e) => text("uptime_mode", e.target.value)}>
            <option value="real">Real — actual server process uptime</option>
            <option value="fake">Fake — 24-hour cycle starting from a set hour</option>
          </select>
        </label>
        {(draft["uptime_mode"] ?? "real") === "fake" && (
          <label className="block"><span className="lbl">Fake uptime start (hours, 0–23)</span>
            <input className="inp w-full font-mono" type="number" min={0} max={23} step={1} value={draft["fake_uptime_hours"] ?? "0"} onChange={(e) => text("fake_uptime_hours", e.target.value)} />
          </label>
        )}
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">
        Active listings always come from real data. Simulated mode keeps vendors at or above the real count and uses bounded, time-based formulas for online users and 24-hour orders (one order at a time, never decreasing). Fake uptime adds one hour every real hour and resets to zero every 24 hours.
      </p>
    </Panel>
  </div>;
}
