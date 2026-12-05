import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { BroadcastSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/broadcast")({
  head: () => pageHead("Broadcast", "Send announcements to marketplace users."),
  component: () => <RequireLogin admin><BroadcastSection /></RequireLogin>,
});
