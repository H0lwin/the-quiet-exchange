import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/market/content-page";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/pgp")({
  head: () => pageHead("Pgp", "GreyMarket pgp page."),
  component: () => <ContentPage slug="pgp" />,
});
