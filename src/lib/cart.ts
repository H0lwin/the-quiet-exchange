import { getListing } from "./mock-data";
import { shippingOptions, type CartItem } from "./store";

export function groupCart(cart: CartItem[]) {
  const groups: Record<string, { items: (CartItem & { title: string; price: number })[]; sub: number; ship: number }> = {};
  for (const c of cart) {
    const l = getListing(c.listingId); if (!l) continue;
    const g = (groups[l.vendor] ??= { items: [], sub: 0, ship: 0 });
    g.items.push({ ...c, title: l.title, price: l.price });
    g.sub += l.price * c.qty;
    g.ship += shippingOptions.find((s) => s.id === c.shipping)?.usd ?? 0;
  }
  const total = Object.values(groups).reduce((a, g) => a + g.sub + g.ship, 0);
  return { groups, total };
}

