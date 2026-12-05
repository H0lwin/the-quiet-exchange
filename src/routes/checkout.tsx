import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Panel, Price, RequireLogin, Steps } from "@/components/market/bits";
import { usdToBtc, usdToXmr } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { groupCart } from "@/lib/cart";
import { pageHead } from "@/lib/head";
import { checkoutRequest } from "@/lib/api";

export const Route = createFileRoute("/checkout")({
  head: () => pageHead("Checkout", "Pay for your order into escrow."),
  component: () => <RequireLogin><Checkout /></RequireLogin>,
});

function Checkout() {
  const { cart, clearCart, auth } = useStore();
  const navigate = useNavigate();
  const { groups, total } = groupCart(cart);
  const [coin, setCoin] = useState<"BTC" | "XMR" | "USDT" | "TRX">(cart[0]?.coin ?? "XMR");
  const [payments, setPayments] = useState<{ coin: string; network: string; address: string; label: string }[]>([]);
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState(coin === "BTC" ? usdToBtc(total) : usdToXmr(total));
  const [orderId, setOrderId] = useState<string | null>(null);
  const [status, setStatus] = useState<"pending" | "confirmed" | "error">("pending");

  useEffect(() => {
    api<{ coin: string; network: string; address: string; label: string }[]>("/payment-addresses")
      .then(setPayments)
      .catch(() => undefined);
  }, []);

  const selected = payments.filter((p) => p.coin === coin);
  const addr = selected[0]?.address ?? "Payment address not configured";

  useEffect(() => {
    setAmount(coin === "BTC" ? usdToBtc(total) : usdToXmr(total));
  }, [coin, total]);

  useEffect(() => {
    if (step === 1) {
      setStatus("pending");
      toast("Payment submitted. Waiting for administrator confirmation.");
    }
  }, [step]);

  useEffect(() => {
    if (step !== 1 || status !== "pending" || !orderId || !auth) return;
    let active = true;
    const check = () => api<{ status: string }>(`/orders/${orderId}`, {}, auth.token).then((order) => {
      if (!active) return;
      if (["in_escrow", "shipped", "finalized"].includes(order.status)) {
        setStatus("confirmed");
      }
    }).catch(() => undefined);
    check();
    const timer = window.setInterval(check, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [step, status, orderId, auth]);

  if (cart.length === 0 && step === 0) return <Panel title="Checkout" className="mx-auto max-w-lg">Nothing to check out. <Link to="/search">Browse listings</Link></Panel>;
  return (
    <div className="space-y-3">
      <h1>Checkout</h1>
      <Panel title="Escrow status"><Steps steps={["Awaiting Payment", "Paid (in escrow)", "Shipped", "Finalized"]} current={step} /></Panel>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_360px]">
        <Panel title="Order summary">
          <div className="tbl-scroll"><table className="tbl"><thead><tr><th>Vendor</th><th>Items</th><th>Subtotal</th><th>Shipping</th></tr></thead>
            <tbody>{Object.entries(groups).map(([v, g]) => <tr key={v}><td>{v}</td><td className="min-w-[180px] break-words">{g.items.map((i) => `${i.qty}x ${i.title}`).join(", ")}</td><td className="mono">${g.sub.toFixed(2)}</td><td className="mono">${g.ship.toFixed(2)}</td></tr>)}</tbody></table></div>
          <div className="mt-2 flex justify-end gap-2 text-[13px]">Total: <Price usd={total} /></div>
        </Panel>
        <Panel title="Payment">
          <div className="mb-2 text-[12px]">Currency: {(["BTC", "XMR", "USDT", "TRX"] as const).map((c) => <label key={c} className="mr-3"><input type="radio" checked={coin === c} onChange={() => setCoin(c)} /> {c}</label>)}</div>
          <div className="flex gap-2">
            <div className="grid h-[110px] w-[110px] shrink-0 grid-cols-7 gap-px border border-border bg-field p-1" aria-label="QR code placeholder">
              {Array.from({ length: 49 }, (_, i) => <div key={i} className={(i * 7 + (i % 5)) % 3 === 0 ? "bg-foreground" : ""} />)}
            </div>
            <div className="min-w-0 text-[12px]">
              <span className="lbl">Send exactly</span>
              <div className="mono font-bold text-primary">{amount} {coin}</div>
              <span className="lbl mt-1">to deposit address</span>
              <div className="mono break-all border border-border bg-field p-1 text-[11px]">{addr}</div>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Address valid for 2 hours. Funds are held in escrow until you finalize. {coin === "BTC" ? "3 confirmations required." : "10 confirmations required."}</p>
          {step === 0 && <button className="btn btn-primary mt-2 w-full" onClick={async () => {
            if (!auth) return;
            try {
              const order = await checkoutRequest(auth.token);
              setOrderId(order.id);
              setStep(1);
              clearCart();
              toast(`${order.id}: order created. Payment remains simulated.`);
            } catch (error) {
              toast(error instanceof Error ? error.message : "Could not create order");
            }
          }}>I have sent the payment</button>}
          {step === 1 && status === "pending" && <div className="mt-2 text-center text-sm text-muted-foreground">Waiting for payment confirmation...</div>}
          {status === "confirmed" && <button className="btn mt-2 w-full" onClick={() => navigate({ to: "/orders" })}>View my orders</button>}
          {step >= 1 && status === "error" && <div className="mt-2 text-center text-sm text-red-500">Error checking payment status. Please try again later.</div>}
        </Panel>
      </div>
    </div>
  );
}
