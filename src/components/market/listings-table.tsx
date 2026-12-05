import { Link } from "@tanstack/react-router";
import type { Listing } from "@/lib/mock-data";
import { useStore } from "@/lib/store";
import { Price, Thumb, VendorLink } from "./bits";
import { toast } from "sonner";

export function ListingsTable({ items }: { items: Listing[] }) {
  const { addToCart } = useStore();
  const buy = (id: string) => {
    addToCart({ listingId: id, qty: 1, shipping: "instant", coin: "XMR" });
    toast("Added to cart");
  };
  return (
    <>
      {/* Mobile: cards instead of a horizontally scrolling wide table. */}
      <div className="space-y-2 md:hidden">
        {items.map((l) => (
          <div key={l.id} className="border border-border bg-row-alt p-2">
            <div className="flex gap-2">
              <Thumb id={l.id} size={56} />
              <div className="min-w-0 flex-1">
                <Link to="/listing/$id" params={{ id: l.id }} className="block break-words font-bold">{l.title}</Link>
                <div className="mt-1 text-[11px] text-muted-foreground"><VendorLink name={l.vendor} /></div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <Price usd={l.price} stacked={false} />
                  <button className="btn btn-primary btn-sm" disabled={l.stock === 0} onClick={() => buy(l.id)}>Buy</button>
                </div>
              </div>
            </div>
            <div className="mt-1 break-words text-[11px] text-muted-foreground">
              <span className="mono">{l.id}</span> · Sold {l.sold} · {l.stock > 0 ? `${l.stock} in stock` : <span className="text-destructive">Out of stock</span>}
              {l.escrow ? " · Escrow" : ""}{l.fe ? " · FE" : ""} · {l.from} → {l.to}
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="py-4 text-center text-muted-foreground">No listings match your criteria.</p>}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="tbl">
          <thead><tr><th className="w-[70px]"></th><th>Title</th><th>Vendor</th><th>Ships From → To</th><th>Price</th><th></th></tr></thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id}>
                <td><Thumb id={l.id} /></td>
                <td className="min-w-[220px]">
                  <Link to="/listing/$id" params={{ id: l.id }} className="font-bold">{l.title}</Link>
                  <div className="text-[11px] text-muted-foreground">
                    <span className="mono">{l.id}</span> · Sold {l.sold} · {l.stock > 0 ? `${l.stock} in stock` : <span className="text-destructive">Out of stock</span>}
                    {l.escrow ? " · Escrow" : ""}{l.fe ? " · FE" : ""}
                  </div>
                </td>
                <td><VendorLink name={l.vendor} /></td>
                <td className="whitespace-nowrap">{l.from} → {l.to}</td>
                <td className="whitespace-nowrap"><Price usd={l.price} /></td>
                <td><button className="btn btn-primary btn-sm" disabled={l.stock === 0} onClick={() => buy(l.id)}>Buy</button></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">No listings match your criteria.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
