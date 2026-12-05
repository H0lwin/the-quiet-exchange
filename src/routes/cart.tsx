import { createFileRoute, Link } from "@tanstack/react-router";
import { Panel, Price, Thumb, VendorLink } from "@/components/market/bits";
import { shippingOptions, useStore } from "@/lib/store";
import { groupCart } from "@/lib/cart";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/cart")({
  head: () => pageHead("Cart", "Your shopping cart."),
  component: CartPage,
});

function CartPage() {
  const { cart, updateQty, removeFromCart, clearCart } = useStore();
  const { groups, total } = groupCart(cart);
  if (cart.length === 0) return <Panel title="Shopping Cart" className="mx-auto max-w-lg"><p className="mb-2">Your cart is empty.</p><Link to="/search" className="btn">Browse listings</Link></Panel>;
  return (
    <div className="space-y-3">
      <h1>Shopping Cart</h1>
      {Object.entries(groups).map(([vendor, g]) => (
        <Panel key={vendor} title={<>Vendor: <span className="normal-case"><VendorLink name={vendor} /></span></>}>
          <div className="space-y-2 md:hidden">
            {g.items.map((i) => (
              <div key={i.listingId} className="border border-border bg-row-alt p-2">
                <div className="flex gap-2">
                  <Thumb id={i.listingId} size={48} />
                  <div className="min-w-0 flex-1">
                    <Link to="/listing/$id" params={{ id: i.listingId }} className="block break-words font-bold">{i.title}</Link>
                    <div className="text-[11px] text-muted-foreground">Pay with {i.coin} · {shippingOptions.find((s) => s.id === i.shipping)?.label}</div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <input type="number" min={1} className="inp w-16" value={i.qty} onChange={(e) => updateQty(i.listingId, Number(e.target.value) || 1)} aria-label="Quantity" />
                      <Price usd={i.price * i.qty} stacked={false} />
                    </div>
                  </div>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted-foreground">Unit ${i.price.toFixed(2)}</span>
                  <button className="btn btn-sm btn-danger" onClick={() => removeFromCart(i.listingId)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block"><table className="tbl">
            <thead><tr><th></th><th>Item</th><th>Shipping</th><th>Qty</th><th>Unit</th><th>Line total</th><th></th></tr></thead>
            <tbody>{g.items.map((i) => (
              <tr key={i.listingId}>
                <td className="w-[50px]"><Thumb id={i.listingId} size={40} /></td>
                <td><Link to="/listing/$id" params={{ id: i.listingId }}>{i.title}</Link><div className="text-[11px] text-muted-foreground">Pay with {i.coin}</div></td>
                <td>{shippingOptions.find((s) => s.id === i.shipping)?.label}</td>
                <td><input type="number" min={1} className="inp w-16" value={i.qty} onChange={(e) => updateQty(i.listingId, Number(e.target.value) || 1)} aria-label="Quantity" /></td>
                <td className="mono">${i.price.toFixed(2)}</td>
                <td><Price usd={i.price * i.qty} /></td>
                <td><button className="btn btn-sm btn-danger" onClick={() => removeFromCart(i.listingId)}>Remove</button></td>
              </tr>))}
            </tbody></table></div>
          <div className="mt-1 text-right text-[12px]">Subtotal: <span className="mono">${g.sub.toFixed(2)}</span> · Shipping: <span className="mono">${g.ship.toFixed(2)}</span></div>
        </Panel>
      ))}
      <div className="panel flex flex-wrap items-center justify-between gap-2 p-2">
        <button className="btn" onClick={clearCart}>Empty cart</button>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:gap-3"><span>Total:</span><Price usd={total} stacked={false} /><Link to="/checkout" className="btn btn-primary w-full sm:w-auto">Proceed to Checkout</Link></div>
      </div>
    </div>
  );
}
