import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { getVendor, usdToBtc, usdToXmr, type OrderStatus } from "@/lib/mock-data";
import { useStore } from "@/lib/store";

export function LevelBadge({ level }: { level: number }) {
  return <span className="tag mono text-muted-foreground">Lv.{level}</span>;
}
export function VendorLink({ name }: { name: string }) {
  const v = getVendor(name);
  return (
    <span className="whitespace-nowrap">
      <Link to="/vendor/$name" params={{ name }}>{name}</Link>{" "}
      {v && <><LevelBadge level={v.level} /> <span className="text-success text-[11px]">{v.rating}%</span></>}
    </span>
  );
}
export function Price({ usd, stacked = true }: { usd: number; stacked?: boolean }) {
  return (
    <span className={stacked ? "block" : ""}>
      <span className="mono font-bold text-primary">${usd.toFixed(2)}</span>
      <span className={`mono text-[10px] text-muted-foreground ${stacked ? "block" : " ml-2"}`}>{usdToBtc(usd)} BTC / {usdToXmr(usd)} XMR</span>
    </span>
  );
}
export function Thumb({ id, size = 60 }: { id: string; size?: number }) {
  return (
    <div className="flex shrink-0 items-center justify-center border border-border bg-field mono text-[9px] text-muted-foreground" style={{ width: size, height: size }}>
      IMG {id.slice(-3)}
    </div>
  );
}
export function Panel({ title, children, className = "", right }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <div className={`panel ${className}`}>
      {title && <div className="panel-h flex items-center justify-between gap-2"><span>{title}</span>{right}</div>}
      <div className="p-2">{children}</div>
    </div>
  );
}
export function StatusText({ s }: { s: OrderStatus | string }) {
  const cls = s === "Finalized" || s === "Closed" ? "text-success" : s === "Disputed" || s === "Cancelled" ? "text-destructive" : s === "Awaiting Payment" || s === "Open" ? "text-primary" : "text-heading";
  return <span className={`tag ${cls}`}>{s}</span>;
}
export function RequireLogin({ children, vendor = false, admin = false }: { children: ReactNode; vendor?: boolean; admin?: boolean }) {
  const { auth, setRole } = useStore();
  if (!auth) return (
    <Panel title="Login required" className="mx-auto max-w-md">
      <p className="mb-2">You must be logged in to view this page.</p>
      <Link to="/login" className="btn btn-primary">Login</Link> <Link to="/register" className="btn">Register</Link>
    </Panel>
  );
  if (vendor && auth.role !== "vendor") return (
    <Panel title="Vendor access only" className="mx-auto max-w-md">
      <p className="mb-2 text-muted-foreground">This area is available to vendor accounts. (Mock: switch this session to vendor mode.)</p>
      <button className="btn btn-primary" onClick={() => setRole("vendor")}>Switch to vendor mode</button>
    </Panel>
  );
  if (admin && auth.role !== "admin") return (
    <Panel title="Administrator access only" className="mx-auto max-w-md">
      <p className="text-muted-foreground">Your signed-in account does not have the administrator role.</p>
    </Panel>
  );
  return <>{children}</>;
}
export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="flex flex-wrap items-center gap-1 text-[12px]">
      {steps.map((s, i) => (
        <span key={s} className="flex items-center gap-1">
          <span className={`border px-2 py-0.5 ${i < current ? "border-border text-success" : i === current ? "border-primary text-primary font-bold" : "border-border text-muted-foreground"}`}>{i + 1}. {s}</span>
          {i < steps.length - 1 && <span className="text-muted-foreground">→</span>}
        </span>
      ))}
    </div>
  );
}
export function Captcha() {
  return (
    <div className="mb-2">
      <span className="lbl">CAPTCHA</span>
      <div className="mb-1 flex h-[50px] w-[180px] items-center justify-center border border-border bg-field mono text-lg tracking-[0.4em] text-muted-foreground line-through decoration-border">x7Kq2P</div>
      <input className="inp w-[180px]" placeholder="Enter characters" />
    </div>
  );
}
