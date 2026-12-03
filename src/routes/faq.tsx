import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/market/content-page";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/faq")({
  head: () => pageHead("Faq", "GreyMarket faq page."),
  component: () => <ContentPage slug="faq" />,
});
