import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/mirrors")({
  head: () => pageHead("Mirrors", "GreyMarket mirrors page."),
  component: () => <Panel title="Mirrors" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
