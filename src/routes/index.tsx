import { createFileRoute, Link } from "@tanstack/react-router";
import { WithSidebar } from "@/components/market/layout";
import { ListingsTable } from "@/components/market/listings-table";
import { Panel, Price, Thumb, VendorLink } from "@/components/market/bits";
import { listings } from "@/lib/mock-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () => pageHead("Home", "Latest and featured listings on GreyMarket."),
  component: Index,
});

function Index() {
  const featured = [0, 6, 10, 2, 8, 17].map((i) => listings[i]!);
  const latest = [...listings].sort((a, b) => b.posted.localeCompare(a.posted)).slice(0, 20);
  return (
    <WithSidebar>
      <div className="mb-2 border border-border bg-panel px-2 py-1 text-[12px]">
        <span className="font-bold text-primary">NOTICE:</span> Scheduled maintenance Dec 5, 02:00-03:00 UTC. Always check the <Link to="/mirrors">mirror list</Link> and verify our <Link to="/pgp">PGP key</Link>.
      </div>
      <Panel title="Featured Listings" className="mb-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {featured.map((l) => (
            <div key={l.id} className="border border-border bg-row-alt p-1 hover:bg-accent">
              <Thumb id={l.id} size={60} />
              <Link to="/listing/$id" params={{ id: l.id }} className="mt-1 line-clamp-2 block text-[12px]">{l.title}</Link>
              <div className="text-[11px]"><VendorLink name={l.vendor} /></div>
              <Price usd={l.price} />
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Latest Listings" right={<Link to="/search" className="text-[11px] normal-case">View all »</Link>}>
        <ListingsTable items={latest} />
      </Panel>
    </WithSidebar>
  );
}
