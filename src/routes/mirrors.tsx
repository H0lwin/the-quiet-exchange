import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/market/content-page";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/mirrors")({
  head: () => pageHead("Mirrors", "GreyMarket mirrors page."),
  component: () => <ContentPage slug="mirrors" />,
});
