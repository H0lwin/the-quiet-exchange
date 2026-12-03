import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/account")({
  head: () => pageHead("Account", "GreyMarket account page."),
  component: () => <Panel title="Account" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
