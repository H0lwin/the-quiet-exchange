import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/market/content-page";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/canary")({
  head: () => pageHead("Canary", "GreyMarket canary page."),
  component: () => <ContentPage slug="canary" />,
});
