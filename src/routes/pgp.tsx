import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/pgp")({
  head: () => pageHead("Pgp", "GreyMarket pgp page."),
  component: () => <Panel title="Pgp" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
