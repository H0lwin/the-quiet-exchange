import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { RequireLogin } from "@/components/market/bits";
import { conversations as seed, type Conversation } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/messages")({
  head: () => pageHead("Messages", "Private messages."),
  component: () => <RequireLogin><Messages /></RequireLogin>,
});

function Messages() {
  const [convs, setConvs] = useState<Conversation[]>(seed);
  const [sel, setSel] = useState(seed[0]!.id);
  const [text, setText] = useState("");
  const [pgp, setPgp] = useState(true);
  const c = convs.find((x) => x.id === sel)!;
  const send = () => {
    if (!text.trim()) return;
    const body = pgp ? `-----BEGIN PGP MESSAGE-----\n\nhQIMA${btoa(text).slice(0, 48)}...\n-----END PGP MESSAGE-----` : text;
    setConvs(convs.map((x) => x.id === sel ? { ...x, msgs: [...x.msgs, { from: "you", at: new Date().toISOString().slice(0, 16).replace("T", " "), body }] } : x));
    setText("");
  };
  return (
    <div>
      <div className="mb-2 border border-destructive px-2 py-1 text-[12px] text-destructive">Never share personal info (names, addresses, phone numbers) in plain text. Use PGP.</div>
      <div className="grid border border-border md:grid-cols-[260px_minmax(0,1fr)]">
        <div className="border-b border-border bg-panel md:border-b-0 md:border-r">
          <div className="panel-h">Inbox ({convs.length})</div>
          {convs.map((x) => (
            <button key={x.id} onClick={() => { setSel(x.id); setConvs(convs.map((y) => y.id === x.id ? { ...y, unread: 0 } : y)); }} className={`block w-full border-b border-border px-2 py-1 text-left text-[12px] hover:bg-accent ${sel === x.id ? "bg-accent" : ""}`}>
              <div className="flex justify-between"><b className="text-heading">{x.with}</b>{x.unread > 0 && <span className="text-primary">{x.unread} new</span>}</div>
              <div className="truncate text-muted-foreground">{x.subject}</div>
              <div className="mono text-[10px] text-muted-foreground">{x.msgs.at(-1)?.at}</div>
            </button>
          ))}
        </div>
        <div className="p-2">
          <div className="mb-2 border-b border-border pb-1"><b className="text-heading">{c.subject}</b> <span className="text-[12px] text-muted-foreground">with {c.with}</span></div>
          <div className="space-y-1">{c.msgs.map((m, i) => (
            <div key={i} className="border border-border bg-row-alt p-2 text-[12px]">
              <div className="mb-1 text-[11px] text-muted-foreground"><b className={m.from === "you" ? "text-heading" : "text-primary"}>{m.from}</b> · <span className="mono">{m.at}</span></div>
              <div className={`whitespace-pre-wrap ${m.body.startsWith("-----BEGIN") ? "mono text-[11px]" : ""}`}>{m.body}</div>
            </div>))}
          </div>
          <textarea className="inp mt-2 h-24 w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message..." aria-label="Message" />
          <div className="mt-1 flex items-center gap-3"><button className="btn btn-primary" onClick={send}>Send</button><label className="text-[12px]"><input type="checkbox" checked={pgp} onChange={(e) => setPgp(e.target.checked)} /> Encrypt with PGP</label></div>
        </div>
      </div>
    </div>
  );
}
