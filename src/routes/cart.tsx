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
          <div className="overflow-x-auto"><table className="tbl">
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
        <div className="flex items-center gap-3"><span>Total:</span><Price usd={total} /><Link to="/checkout" className="btn btn-primary">Proceed to Checkout</Link></div>
      </div>
    </div>
  );
}
