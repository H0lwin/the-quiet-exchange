import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/canary")({
  head: () => pageHead("Canary", "GreyMarket canary page."),
  component: () => <Panel title="Canary" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
