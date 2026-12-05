import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { SupportSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/support")({
  head: () => pageHead("Support inbox", "Respond to customer support tickets."),
  component: () => <RequireLogin admin><SupportSection /></RequireLogin>,
});
