import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/faq")({
  head: () => pageHead("Faq", "GreyMarket faq page."),
  component: () => <Panel title="Faq" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
