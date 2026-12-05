import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin, StatusText } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/account")({
  head: () => pageHead("Account", "Account dashboard and settings."),
  component: () => <RequireLogin><AccountDashboard /></RequireLogin>,
});

type Summary = {
  balances: { coin:string; available:number }[];
  order_count:number;
  open_orders:number;
  ticket_count:number;
  unread_messages:number;
  recent_orders: { id:string; status:string; total_usd:number; created_at:string }[];
  recent_tickets: { id:string; subject:string; status:string; updated_at:string }[];
};

function AccountDashboard() {
  const { auth } = useStore();
  const [summary,setSummary] = useState<Summary|null>(null);
  const [current,setCurrent] = useState("");
  const [next,setNext] = useState("");
  const [note,setNote] = useState("");
  const [error,setError] = useState("");

  useEffect(() => { if (auth) api<Summary>("/account/summary",{},auth.token).then(setSummary).catch((reason)=>setError(reason instanceof Error?reason.message:"Could not load account")); },[auth]);

  const changePassword = async (event:React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    setNote("");
    try {
      await api<void>("/account/password",{method:"PATCH",body:JSON.stringify({current_password:current,new_password:next})},auth.token);
      setCurrent(""); setNext(""); setNote("Password updated.");
    } catch (reason) { setNote(reason instanceof Error?reason.message:"Unable to update password"); }
  };

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h1>Account dashboard</h1><span className="tag text-primary">{auth?.role.toUpperCase()}</span></div>
    {error && <div className="border border-destructive p-2 text-destructive">{error}</div>}

    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <Panel title="Orders"><span className="mono text-lg text-heading">{summary?.order_count ?? 0}</span><div className="text-[11px] text-muted-foreground">{summary?.open_orders ?? 0} open</div></Panel>
      <Panel title="Messages"><span className="mono text-lg text-heading">{summary?.unread_messages ?? 0}</span><div className="text-[11px] text-muted-foreground">unread</div></Panel>
      <Panel title="Support"><span className="mono text-lg text-heading">{summary?.ticket_count ?? 0}</span><div className="text-[11px] text-muted-foreground">tickets</div></Panel>
      <Panel title="Wallet"><div className="space-y-1">{summary?.balances.map((balance)=><div key={balance.coin} className="mono text-heading">{balance.available.toFixed(balance.coin=== "BTC"?6:4)} {balance.coin}</div>)}</div></Panel>
    </div>

    <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <Panel title="Recent orders" right={<Link to="/orders" className="btn btn-sm">View all</Link>}>
          {summary?.recent_orders.length ? <div className="tbl-scroll"><table className="tbl"><thead><tr><th>Order</th><th>Total</th><th>Status</th><th>Date</th></tr></thead><tbody>{summary.recent_orders.map((order)=><tr key={order.id}><td className="mono whitespace-nowrap"><Link to="/orders/$id" params={{id:order.id}}>{order.id}</Link></td><td className="mono">${order.total_usd.toFixed(2)}</td><td><StatusText s={order.status}/></td><td className="mono whitespace-nowrap">{order.created_at}</td></tr>)}</tbody></table></div> : <p className="text-[12px] text-muted-foreground">No orders yet.</p>}
        </Panel>
        <Panel title="Recent support tickets" right={<Link to="/support" className="btn btn-sm">Open support</Link>}>
          {summary?.recent_tickets.length ? <div className="tbl-scroll"><table className="tbl"><thead><tr><th>ID</th><th>Subject</th><th>Status</th></tr></thead><tbody>{summary.recent_tickets.map((ticket)=><tr key={ticket.id}><td className="mono whitespace-nowrap">{ticket.id}</td><td className="break-words">{ticket.subject}</td><td><StatusText s={ticket.status}/></td></tr>)}</tbody></table></div> : <p className="text-[12px] text-muted-foreground">No support tickets.</p>}
        </Panel>
      </div>

      <div className="space-y-3">
        <Panel title="Quick actions"><div className="grid grid-cols-2 gap-1"><Link to="/wallet" className="btn">Wallet</Link><Link to="/cart" className="btn">Cart</Link><Link to="/messages" className="btn">Messages</Link><Link to="/support" className="btn">Support</Link></div></Panel>
        <Panel title="Security"><form onSubmit={changePassword} className="space-y-2"><p className="text-[12px] text-muted-foreground">Signed in as <b className="text-heading">{auth?.user}</b></p><label className="block"><span className="lbl">Current password</span><input className="inp w-full" type="password" value={current} onChange={(event)=>setCurrent(event.target.value)} required /></label><label className="block"><span className="lbl">New password</span><input className="inp w-full" type="password" minLength={4} value={next} onChange={(event)=>setNext(event.target.value)} required /></label><button className="btn btn-primary">Change password</button>{note&&<p className="text-[12px]">{note}</p>}</form></Panel>
      </div>
    </div>
  </div>;
}
