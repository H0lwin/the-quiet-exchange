import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/market/content-page";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/rules")({
  head: () => pageHead("Rules", "GreyMarket rules page."),
  component: () => <ContentPage slug="rules" />,
});
