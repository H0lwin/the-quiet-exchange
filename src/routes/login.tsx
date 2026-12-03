import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/login")({
  head: () => pageHead("Login", "GreyMarket login page."),
  component: () => <Panel title="Login" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
