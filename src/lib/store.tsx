import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type AuthResponse } from "@/lib/api";

export type CartItem = { listingId: string; qty: number; shipping: string; coin: "BTC" | "XMR" };
type Auth = { user: string; role: "buyer" | "vendor" | "admin"; token: string } | null;
type Store = {
  auth: Auth;
  login: (session: AuthResponse) => void;
  logout: () => void;
  setRole: (r: "buyer" | "vendor") => void;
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
  useEffect(() => {
    try {
      const a = localStorage.getItem("mkt_auth");
      const c = localStorage.getItem("mkt_cart");
      if (a) setAuth(JSON.parse(a) as Auth);
      if (c) setCart(JSON.parse(c) as CartItem[]);
    } catch { /* ignore */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem("mkt_auth", JSON.stringify(auth)); }, [auth, ready]);
  useEffect(() => { if (ready) localStorage.setItem("mkt_cart", JSON.stringify(cart)); }, [cart, ready]);

  const value: Store = {
    auth,
    login: (session) => setAuth({ user: session.user.username, role: session.user.role, token: session.token }),
    logout: () => setAuth(null),
    setRole: (role) => setAuth((a) => (a ? { ...a, role } : a)),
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
