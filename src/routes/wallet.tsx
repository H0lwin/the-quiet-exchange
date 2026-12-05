import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

type Wallet = { balances: { coin: string; available: number; deposit_address: string }[]; transactions: { id: string; type: string; coin: string; amount: number; status: string; created_at: string }[] };
type PaymentAddress = { coin: string; network: string; address: string; label: string };

export const Route = createFileRoute("/wallet")({ head: () => pageHead("Wallet", "Balances and transaction history."), component: () => <RequireLogin><WalletPage /></RequireLogin> });

function WalletPage() {
  const { auth } = useStore();
  const [data, setData] = useState<Wallet | null>(null);
  const [payments, setPayments] = useState<PaymentAddress[]>([]);
  const [error, setError] = useState("");
  const [coin, setCoin] = useState("BTC");
  const [amount, setAmount] = useState("");
  const [destination, setDestination] = useState("");
  const [note, setNote] = useState("");

  const load = () => {
    if (!auth) return;
    api<Wallet>("/wallet", {}, auth.token).then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load wallet"));
  };

  useEffect(load, [auth]);
  useEffect(() => { api<PaymentAddress[]>("/payment-addresses").then(setPayments).catch(() => undefined); }, []);

  const withdraw = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth) return;
    try {
      const result = await api<{ id: string }>("/wallet/withdrawals", { method: "POST", body: JSON.stringify({ coin, amount: Number(amount), destination }) }, auth.token);
      setAmount(""); setDestination(""); setNote(`Withdrawal ${result.id} submitted for review.`);
      load();
    } catch (e) { setNote(e instanceof Error ? e.message : "Could not submit withdrawal"); }
  };

  return <div className="space-y-3">
    <h1>Wallet</h1>
    {error && <p className="text-destructive">{error}</p>}
    <div className="grid gap-3 md:grid-cols-2">
      {data?.balances.map((b) => <Panel key={b.coin} title={`${b.coin} balance`}><div className="mono text-lg text-primary">{b.available.toFixed(b.coin === "BTC" ? 6 : 4)} {b.coin}</div></Panel>)}
    </div>
    <div className="grid gap-3 lg:grid-cols-[1fr_360px]">
      <Panel title="Deposit addresses">
        {!payments.length ? <p className="text-[12px] text-muted-foreground">No payment addresses are configured.</p> : <div className="grid gap-2 md:grid-cols-2">
          {payments.map((payment, index) => <div key={`${payment.coin}-${payment.network}-${index}`} className="border border-border bg-row-alt p-2"><div className="flex items-center justify-between gap-2"><b className="text-heading">{payment.coin}</b><span className="tag">{payment.network}</span></div>{payment.label && <div className="mt-1 text-[11px] text-muted-foreground">{payment.label}</div>}<div className="mono mt-1 break-all border border-border bg-field p-1 text-[11px]">{payment.address}</div></div>)}
        </div>}
      </Panel>
      <Panel title="Withdraw"><form className="space-y-2" onSubmit={withdraw}>
        <label className="block"><span className="lbl">Coin</span><select className="inp w-full" value={coin} onChange={(e) => setCoin(e.target.value)}>
          {(data?.balances.length ? data.balances.map((b) => b.coin) : ["BTC", "XMR", "USDT", "TRX"]).map((c) => <option key={c}>{c}</option>)}
        </select></label>
        <label className="block"><span className="lbl">Amount</span><input className="inp w-full" type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
        <label className="block"><span className="lbl">Destination address</span><input className="inp w-full" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Withdrawal address" required /></label>
        <button className="btn btn-primary w-full">Request withdrawal</button>
        {note && <p className="text-[12px]">{note}</p>}
      </form></Panel>
    </div>
    <Panel title="Transaction history">
      <div className="space-y-2 md:hidden">
        {data?.transactions.map((t) => (
          <div key={t.id} className="border border-border bg-row-alt p-2 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="mono break-all">{t.id}</span>
              <span className="tag">{t.status}</span>
            </div>
            <div className="mt-1 flex flex-wrap justify-between gap-2">
              <span>{t.type} · {t.coin}</span>
              <span className="mono">{t.amount} {t.coin}</span>
            </div>
            <div className="mono mt-1 text-[10px] text-muted-foreground">{t.created_at}</div>
          </div>
        ))}
        {data && data.transactions.length === 0 && <p className="text-[12px] text-muted-foreground">No transactions yet.</p>}
      </div>
      <div className="tbl-scroll hidden md:block"><table className="tbl"><thead><tr><th>ID</th><th>Type</th><th>Coin</th><th>Amount</th><th>Status</th><th>Time</th></tr></thead><tbody>{data?.transactions.map((t) => <tr key={t.id}><td className="mono whitespace-nowrap">{t.id}</td><td>{t.type}</td><td>{t.coin}</td><td className="mono">{t.amount}</td><td>{t.status}</td><td className="mono whitespace-nowrap">{t.created_at}</td></tr>)}</tbody></table></div>
      {data && data.transactions.length === 0 && <p className="hidden text-[12px] text-muted-foreground md:block">No transactions yet.</p>}
    </Panel>
  </div>;
}
