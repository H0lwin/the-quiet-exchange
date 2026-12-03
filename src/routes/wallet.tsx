import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/wallet")({
  head: () => pageHead("Wallet", "GreyMarket wallet page."),
  component: () => <Panel title="Wallet" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
