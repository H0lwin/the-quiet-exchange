import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { ONION } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { api } from "@/lib/api";

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return now;
}

export function Header() {
  const { auth, logout, cart } = useStore();
  const [brand,setBrand] = useState({site_name:"GREYMARKET",site_logo:"",site_tagline:"est. 2019"});
  useEffect(() => { api<typeof brand>("/site-settings").then(setBrand).catch(()=>undefined); }, []);
  const now = useClock();
  const [left, setLeft] = useState(900);
  const navigate = useNavigate();
  useEffect(() => {
    if (!auth) return;
    setLeft(900);
    const reset = () => setLeft(900);
    window.addEventListener("click", reset);
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => { clearInterval(t); window.removeEventListener("click", reset); };
  }, [auth]);
  useEffect(() => { if (auth && left === 0) { logout(); navigate({ to: "/login" }); } }, [left, auth, logout, navigate]);
  const cartCount = cart.reduce((a, c) => a + c.qty, 0);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const [unreadMessages,setUnreadMessages] = useState(0);
  useEffect(()=>{if(auth)api<{unread:number}[]>('/messages',{},auth.token).then((items)=>setUnreadMessages(items.reduce((sum,item)=>sum+item.unread,0))).catch(()=>undefined)},[auth]);
  return (
    <header className="border-b border-border bg-panel">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
        <div className="min-w-0">
          {brand.site_logo && <span className="mr-2 text-[18px]">{brand.site_logo}</span>}
          <Link to="/" className="text-[18px] font-bold text-heading no-underline hover:no-underline">{brand.site_name}</Link>
          <span className="ml-2 text-[11px] text-muted-foreground">{brand.site_tagline}</span>
          <div className="mono truncate text-[10px] text-muted-foreground">{ONION}</div>
        </div>
        <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          {auth ? (
            <>
              <Link to="/wallet">Balance: <span className="mono">0.00421 BTC / 1.4090 XMR</span></Link>
              <Link to="/cart">Cart ({cartCount})</Link>
              <Link to="/orders">Orders</Link>
              <Link to="/messages">Messages ({unreadMessages})</Link>
              <Link to="/support">Support</Link>
              {auth.role === "vendor" && <Link to="/dashboard">Vendor Panel</Link>}
              {auth.role === "admin" && <Link to="/admin">Admin Panel</Link>}
              <Link to="/account">Account [{auth.user}]</Link>
              <button className="text-destructive hover:underline" onClick={() => { logout(); navigate({ to: "/login" }); }}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/cart">Cart ({cartCount})</Link>
              <Link to="/support">Support</Link>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </div>
      <div className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-1 text-[11px] text-muted-foreground">
          <SearchBar />
          <div className="mono">
            Server time (UTC): {now ? now.toISOString().slice(0, 19).replace("T", " ") : "----------"}
            {auth && <span className="ml-3">Auto-logout in {mm}:{ss}</span>}
          </div>
        </div>
      </div>
    </header>
  );
}

type ApiCategory = { slug:string; name:string; count:number; subs:{slug:string;name:string;count:number}[] };

function SearchBar() {
  const [categories,setCategories] = useState<ApiCategory[]>([]);
  const [q,setQ]=useState("");
  const [cat,setCat]=useState("");
  const [results,setResults]=useState<import("@/lib/mock-data").Listing[]>([]);
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(-1);
  const navigate=useNavigate();
  useEffect(()=>{api<ApiCategory[]>("/categories").then(setCategories).catch(()=>undefined)},[]);
  useEffect(()=>{if(q.trim().length<2){setResults([]);setOpen(false);return}const timer=window.setTimeout(()=>{const params=new URLSearchParams({q:q.trim(),category:cat});api<import("@/lib/mock-data").Listing[]>(`/listings?${params}`).then((items)=>{setResults(items.slice(0,6));setOpen(true);setActive(-1)}).catch(()=>{setResults([]);setOpen(false)});return ()=>undefined},150);return ()=>window.clearTimeout(timer)},[q,cat]);
  const submit=(event:React.FormEvent)=>{event.preventDefault();if(active>=0&&results[active]){navigate({to:"/listing/$id",params:{id:results[active].id}});return}navigate({to:"/search",search:{q,cat}})};
  return (
    <div className="relative">
      <form className="flex flex-wrap items-center gap-1" onSubmit={submit}>
        <select className="inp py-[2px] text-[12px]" value={cat} onChange={(e)=>setCat(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c)=><option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <input className="inp w-[220px] py-[2px] text-[12px] sm:w-[320px]" placeholder="Search listings..." value={q} onChange={(e)=>{setQ(e.target.value);setOpen(true)}} onKeyDown={(e)=>{if(e.key=== "ArrowDown"&&results.length){e.preventDefault();setActive((n)=>Math.min(n+1,results.length-1))}if(e.key=== "ArrowUp"&&results.length){e.preventDefault();setActive((n)=>Math.max(n-1,0))}if(e.key=== "Escape")setOpen(false)}} aria-label="Search"/>
        <button className="btn btn-primary" type="submit">Search</button>
        <Link to="/search" search={{adv:1}} className="ml-1">Advanced Search</Link>
      </form>
      {open&&q.trim().length>=2&&<div className="absolute z-50 mt-1 w-[520px] max-w-[calc(100vw-24px)] border border-border bg-panel p-1 shadow-none">
        {results.map((item,index)=>
          <button type="button" key={item.id} onClick={()=>navigate({to:"/listing/$id",params:{id:item.id}})} className={`flex w-full items-center gap-2 border-b border-border p-1 text-left last:border-b-0 ${active===index?"bg-accent":"hover:bg-accent"}`}>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-border bg-field text-[9px] text-muted-foreground">IMG</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-heading">{item.title}</b>
              <span className="block text-[11px] text-muted-foreground">{item.cat} · {item.vendor}</span>
            </span>
            <b className="mono text-primary">${item.price.toFixed(2)}</b>
          </button>
        )}
        {results.length===0&&<div className="p-2 text-[12px] text-muted-foreground">No live matches. Press Enter to search all listings.</div>}
      </div>}
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState<Record<string, boolean>>({ "digital-goods": true });
  const [categories,setCategories] = useState<ApiCategory[]>([]);
  const navigate = useNavigate();
  useEffect(() => { api<ApiCategory[]>("/categories").then(setCategories).catch(()=>undefined); }, []);
  return (
    <>
      <div className="mb-2 md:hidden">
        <select className="inp w-full" defaultValue="" aria-label="Browse category" onChange={(e) => navigate({ to: "/search", search: { cat: e.target.value } })}>
          <option value="" disabled>Browse categories...</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.count.toLocaleString()})</option>)}
        </select>
      </div>
      <aside className="hidden w-[220px] shrink-0 space-y-2 md:block">
        <div className="panel">
          <div className="panel-h">Categories</div>
          <ul className="py-1 text-[12px]">
            {categories.map((c) => (
              <li key={c.slug}>
                <div className="flex items-center gap-1 px-2 py-[2px] hover:bg-accent">
                  <button className="mono w-3 text-muted-foreground" onClick={() => setOpen((o) => ({ ...o, [c.slug]: !o[c.slug] }))} aria-label={`Toggle ${c.name}`}>{open[c.slug] ? "-" : "+"}</button>
                  <Link to="/search" search={{ cat: c.slug }}>{c.name}</Link>
                  <span className="text-muted-foreground">({c.count.toLocaleString()})</span>
                </div>
                {open[c.slug] && (
                  <ul className="ml-6 border-l border-border">
                    {c.subs.map((s) => (
                      <li key={s.slug} className="px-2 py-[1px] hover:bg-accent">
                        <Link to="/search" search={{ cat: c.slug, sub: s.slug }} className="text-foreground">{s.name}</Link>{" "}
                        <span className="text-muted-foreground">({s.count})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="panel text-[12px]">
          <div className="panel-h">Market Stats</div>
          <table className="w-full"><tbody>
            {[["Users online", "3,418"], ["Active listings", "5,723"], ["Vendors", "412"], ["Orders (24h)", "1,906"], ["Uptime", "99.1%"]].map(([k, v]) => (
              <tr key={k}><td className="px-2 py-[1px] text-muted-foreground">{k}</td><td className="mono px-2 text-right">{v}</td></tr>
            ))}
          </tbody></table>
        </div>
      </aside>
    </>
  );
}

export function Footer() {
  const [footer,setFooter] = useState("Mock interface — no real transactions.");
  useEffect(() => { api<{footer_text:string}>("/site-settings").then((brand)=>setFooter(brand.footer_text)).catch(()=>undefined); }, []);
  return (
    <footer className="mt-6 border-t border-border py-3 text-center text-[11px] text-muted-foreground">
      <div className="space-x-3">
        <Link to="/rules">Rules</Link><Link to="/faq">FAQ</Link><Link to="/mirrors">Mirrors</Link>
        <Link to="/pgp">PGP Key</Link><Link to="/canary">Canary</Link><Link to="/support">Contact</Link>
      </div>
      <div className="mt-1">You are using a secure session. Always verify the URL against the signed mirror list.</div>
      <div>{footer}</div>
    </footer>
  );
}

export function WithSidebar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
