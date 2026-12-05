import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin, StatusText } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

type Ticket = { id: string; subject: string; status: string; updated_at: string };
type TicketDetail = { id: string; subject: string; status: string; messages: { sender: string; body: string; created_at: string }[] };

export const Route = createFileRoute("/support/")({
  head: () => pageHead("Support", "Support tickets."),
  component: () => <RequireLogin><Support /></RequireLogin>,
});

function Support() {
  const { auth } = useStore();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");

  const load = () => {
    if (!auth) return;
    api<Ticket[]>("/tickets", {}, auth.token)
      .then((items) => {
        setTickets(items);
        setSelected((current) => current || items[0]?.id || "");
      })
      .catch((e: unknown) => setNote(e instanceof Error ? e.message : "Could not load tickets"));
  };

  useEffect(load, [auth]);
  useEffect(() => {
    if (auth && selected) api<TicketDetail>(`/tickets/${selected}`, {}, auth.token).then(setDetail).catch(() => setDetail(null));
  }, [auth, selected]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    try {
      const created = await api<{ id: string }>("/tickets", { method: "POST", body: JSON.stringify({ subject, message }) }, auth.token);
      setSubject(""); setMessage(""); setNote("Ticket created."); setSelected(created.id); load();
    } catch (x) { setNote(x instanceof Error ? x.message : "Could not create ticket"); }
  };

  const sendReply = async () => {
    if (!auth || !selected || !reply.trim()) return;
    try {
      await api<void>(`/tickets/${selected}/messages`, { method: "POST", body: JSON.stringify({ body: reply }) }, auth.token);
      setReply(""); setDetail(await api<TicketDetail>(`/tickets/${selected}`, {}, auth.token)); load();
    } catch (x) { setNote(x instanceof Error ? x.message : "Could not send reply"); }
  };

  return <div className="space-y-3">
    {note && <div className="border border-border p-2 text-[12px]">{note}</div>}
    <div className="grid gap-3 md:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-3">
        <Panel title={`My tickets (${tickets.length})`}>
          {tickets.length === 0 ? <p className="text-[12px] text-muted-foreground">No tickets yet.</p> : <>
            <div className="space-y-2 md:hidden">
              {tickets.map((t) => (
                <button key={t.id} onClick={() => setSelected(t.id)} className={`block w-full border border-border bg-row-alt p-2 text-left text-[12px] ${selected === t.id ? "border-primary" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="mono">{t.id}</span><StatusText s={t.status} /></div>
                  <div className="mt-1 break-words">{t.subject}</div>
                  <div className="mono mt-1 text-[10px] text-muted-foreground">{t.updated_at}</div>
                </button>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block"><table className="tbl">
              <thead><tr><th>ID</th><th>Subject</th><th>Status</th><th>Updated</th></tr></thead>
              <tbody>{tickets.map((t) => <tr key={t.id} onClick={() => setSelected(t.id)} className={`cursor-pointer hover:bg-accent ${selected === t.id ? "bg-accent" : ""}`}>
                <td className="mono">{t.id}</td><td>{t.subject}</td><td><StatusText s={t.status} /></td><td className="mono">{t.updated_at}</td>
              </tr>)}</tbody>
            </table></div>
          </>}
        </Panel>
        {detail && <Panel title={`Ticket ${detail.id} — ${detail.subject}`} right={<StatusText s={detail.status} />}>
          <div className="space-y-1">{detail.messages.map((m, i) => <div key={i} className="border border-border bg-row-alt p-2 text-[12px]">
            <b>{m.sender}</b> · <span className="mono text-[11px]">{m.created_at}</span>
            <div className="mt-1 whitespace-pre-wrap break-words">{m.body}</div>
          </div>)}</div>
          <textarea className="inp mt-2 h-24 w-full" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to this ticket..." />
          <button className="btn btn-primary mt-1" onClick={() => void sendReply()}>Send reply</button>
        </Panel>}
      </div>
      <Panel title="Open support ticket" className="min-w-0"><form className="space-y-2" onSubmit={submit}>
        <input className="inp w-full" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
        <textarea className="inp h-28 w-full" placeholder="Describe your issue" value={message} onChange={(e) => setMessage(e.target.value)} required />
        <button className="btn btn-primary">Submit ticket</button>
      </form></Panel>
    </div>
  </div>;
}
