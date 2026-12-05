import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { UsersSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/users")({
  head: () => pageHead("User management", "Manage marketplace accounts and roles."),
  component: () => <RequireLogin admin><UsersSection /></RequireLogin>,
});
