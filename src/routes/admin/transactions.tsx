import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { TransactionsSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/transactions")({
  head: () => pageHead("Transactions", "Review the marketplace transaction queue."),
  component: () => <RequireLogin admin><TransactionsSection /></RequireLogin>,
});
