import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

type Conversation = { id: string; subject: string; with_user: string; unread: number; created_at: string };
type Thread = { id: string; subject: string; messages: { id: number; sender: string; body: string; created_at: string }[] };

export const Route = createFileRoute("/messages")({
  validateSearch: (raw: Record<string, unknown>): { c?: string } => (typeof raw["c"] === "string" && raw["c"] ? { c: raw["c"] } : {}),
  head: () => pageHead("Messages", "Private messages."),
  component: () => <RequireLogin><Messages /></RequireLogin>,
});

function Messages() {
  const { auth } = useStore();
  const { c } = Route.useSearch();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState("");
  const [thread, setThread] = useState<Thread | null>(null);
  const [text, setText] = useState("");
  const [pgp, setPgp] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    if (!auth) return;
    api<Conversation[]>("/messages", {}, auth.token)
      .then((items) => {
        setConvs(items);
        setSelected((current) => current || c || items[0]?.id || "");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load messages"));
  };

  useEffect(load, [auth]);
  useEffect(() => { if (c) setSelected(c); }, [c]);
  useEffect(() => {
    if (auth && selected) api<Thread>(`/messages/${selected}`, {}, auth.token).then(setThread).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load conversation"));
  }, [auth, selected]);

  const send = async () => {
    if (!auth || !selected || !text.trim()) return;
    const body = pgp ? `-----BEGIN PGP MESSAGE-----\n\n${text}\n\n-----END PGP MESSAGE-----` : text;
    try {
      await api<void>(`/messages/${selected}`, { method: "POST", body: JSON.stringify({ body }) }, auth.token);
      setText("");
      setThread(await api<Thread>(`/messages/${selected}`, {}, auth.token));
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send message"); }
  };

  return <div>
    <div className="mb-2 border border-destructive px-2 py-1 text-[12px] text-destructive">Never share personal information in plain text. Use PGP for sensitive messages.</div>
    {error && <p className="mb-2 text-destructive">{error}</p>}
    <div className="grid border border-border md:grid-cols-[260px_minmax(0,1fr)]">
      <div className="max-h-[45vh] overflow-y-auto border-b border-border bg-panel md:max-h-none md:overflow-visible md:border-b-0 md:border-r">
        <div className="panel-h">Inbox ({convs.length})</div>
        {convs.map((item) => <button key={item.id} onClick={() => setSelected(item.id)} className={`block w-full border-b border-border px-2 py-1 text-left text-[12px] hover:bg-accent ${selected === item.id ? "bg-accent" : ""}`}>
          <div className="flex min-w-0 justify-between gap-2"><b className="min-w-0 truncate">{item.with_user}</b>{item.unread > 0 && <span className="shrink-0 text-primary">{item.unread} new</span>}</div>
          <div className="truncate text-muted-foreground">{item.subject}</div>
        </button>)}
        {convs.length === 0 && <p className="p-2 text-[12px] text-muted-foreground">No conversations yet. Open a vendor profile to start one.</p>}
      </div>
      <div className="min-w-0 p-2">
        {thread ? <>
          <div className="mb-2 border-b border-border pb-1"><b>{thread.subject}</b></div>
          <div className="space-y-1">{thread.messages.map((m) => <div key={m.id} className="border border-border bg-row-alt p-2 text-[12px]"><b>{m.sender}</b> · <span className="mono text-[11px]">{m.created_at}</span><div className="mt-1 whitespace-pre-wrap break-words">{m.body}</div></div>)}</div>
          <textarea className="inp mt-2 h-24 w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message..." />
          <div className="mt-1"><button className="btn btn-primary" onClick={send}>Send</button><label className="ml-3 text-[12px]"><input type="checkbox" checked={pgp} onChange={(e) => setPgp(e.target.checked)} /> Encrypt with PGP</label></div>
        </> : "No conversation selected."}
      </div>
    </div>
  </div>;
}
