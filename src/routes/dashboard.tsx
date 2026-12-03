import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/dashboard")({
  head: () => pageHead("Dashboard", "GreyMarket dashboard page."),
  component: () => <Panel title="Dashboard" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
