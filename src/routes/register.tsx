import { createFileRoute } from "@tanstack/react-router";
import { Panel } from "@/components/market/bits";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/register")({
  head: () => pageHead("Register", "GreyMarket register page."),
  component: () => <Panel title="Register" className="mx-auto max-w-lg">This page is not finished yet.</Panel>,
});
