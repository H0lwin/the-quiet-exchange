import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/support/")({
  head: () => pageHead("Support", "GreyMarket support page."),
  component: () => <Panel title="Support" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
