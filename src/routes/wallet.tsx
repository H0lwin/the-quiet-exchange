import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

type Wallet = { balances: { coin: string; available: number; deposit_address: string }[]; transactions: { id: string; type: string; coin: string; amount: number; status: string; created_at: string }[] };
export const Route = createFileRoute("/wallet")({ head: () => pageHead("Wallet", "Balances and transaction history."), component: () => <RequireLogin><WalletPage /></RequireLogin> });
function WalletPage() {
  const { auth } = useStore(); const [data, setData] = useState<Wallet | null>(null); const [error, setError] = useState("");
  useEffect(() => { if (auth) api<Wallet>("/wallet", {}, auth.token).then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not load wallet")); }, [auth]);
  return <div className="space-y-3"><h1>Wallet</h1>{error && <p className="text-destructive">{error}</p>}<div className="grid gap-3 md:grid-cols-2">{data?.balances.map((b) => <Panel key={b.coin} title={`${b.coin} balance`}><div className="mono text-lg text-primary">{b.available.toFixed(b.coin === "BTC" ? 6 : 4)} {b.coin}</div><div className="mt-2 text-[11px] text-muted-foreground">Deposit address</div><div className="mono break-all border border-border bg-field p-1 text-[11px]">{b.deposit_address}</div></Panel>)}</div><Panel title="Transaction history"><table className="tbl"><thead><tr><th>ID</th><th>Type</th><th>Coin</th><th>Amount</th><th>Status</th><th>Time</th></tr></thead><tbody>{data?.transactions.map((t) => <tr key={t.id}><td className="mono">{t.id}</td><td>{t.type}</td><td>{t.coin}</td><td className="mono">{t.amount}</td><td>{t.status}</td><td className="mono">{t.created_at}</td></tr>)}</tbody></table></Panel></div>;
}
