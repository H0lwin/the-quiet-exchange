import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { OrdersSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/orders")({
  head: () => pageHead("Order management", "Review orders and confirm escrow payments."),
  component: () => <RequireLogin admin><OrdersSection /></RequireLogin>,
});
