import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api, UNAUTHORIZED_EVENT, type AuthResponse } from "@/lib/api";

export type CartItem = { listingId: string; qty: number; shipping: string; coin: "BTC" | "XMR" | "USDT" | "TRX" };
type Auth = { user: string; role: "buyer" | "vendor" | "admin"; token: string } | null;
type Store = {
  auth: Auth;
  login: (session: AuthResponse) => void;
  logout: () => void;
  cart: CartItem[];
  addToCart: (i: CartItem) => void;
  updateQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
};
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const authRef = useRef<Auth>(null);
  const checkedToken = useRef<string | null>(null);
  useEffect(() => {
    try {
      const a = localStorage.getItem("mkt_auth");
      const c = localStorage.getItem("mkt_cart");
      if (a) setAuth(JSON.parse(a) as Auth);
      if (c) setCart(JSON.parse(c) as CartItem[]);
    } catch { /* ignore */ }
    setReady(true);
  }, []);
  useEffect(() => { authRef.current = auth; }, [auth]);
  useEffect(() => { if (ready) localStorage.setItem("mkt_auth", JSON.stringify(auth)); }, [auth, ready]);
  useEffect(() => { if (ready) localStorage.setItem("mkt_cart", JSON.stringify(cart)); }, [cart, ready]);

  // A rejected token clears the saved session instead of leaving every page
  // stuck on "invalid or expired token". The token in the event detail keeps a
  // late 401 from an old request from logging out a freshly started session.
  useEffect(() => {
    const onUnauthorized = (event: Event) => {
      const token = (event as CustomEvent<string>).detail;
      if (!authRef.current || authRef.current.token !== token) return;
      setAuth(null);
      toast.error("Your session ended. Please log in again.");
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  // Check a restored session once on load, so an expired token is dropped even
  // on pages that do not fetch protected data immediately.
  useEffect(() => {
    if (!ready || !auth?.token || checkedToken.current === auth.token) return;
    checkedToken.current = auth.token;
    api("/auth/me", {}, auth.token).catch(() => undefined);
  }, [ready, auth]);

  const value: Store = {
    auth,
    login: (session) => setAuth({ user: session.user.username, role: session.user.role, token: session.token }),
    logout: () => setAuth(null),
    cart,
    addToCart: (i) => { if (auth) void api(`/cart/${i.listingId}`, { method: "PUT", body: JSON.stringify({ quantity: i.qty }) }, auth.token).catch(() => undefined); setCart((c) => {
      const ex = c.find((x) => x.listingId === i.listingId);
      return ex ? c.map((x) => (x.listingId === i.listingId ? { ...x, qty: x.qty + i.qty } : x)) : [...c, i];
    }); },
    updateQty: (id, qty) => { if (auth) void api(`/cart/${id}`, { method: "PUT", body: JSON.stringify({ quantity: Math.max(1, qty) }) }, auth.token).catch(() => undefined); setCart((c) => c.map((x) => (x.listingId === id ? { ...x, qty: Math.max(1, qty) } : x))); },
    removeFromCart: (id) => { if (auth) void api(`/cart/${id}`, { method: "DELETE" }, auth.token).catch(() => undefined); setCart((c) => c.filter((x) => x.listingId !== id)); },
    clearCart: () => setCart([]),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}
export const shippingOptions = [
  { id: "instant", label: "Instant digital delivery", usd: 0 },
  { id: "manual", label: "Manual delivery (24h)", usd: 0 },
  { id: "priority", label: "Priority handling", usd: 5 },
];
