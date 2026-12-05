import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { ContentSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/content")({
  head: () => pageHead("Content", "Edit the public information pages."),
  component: () => <RequireLogin admin><ContentSection /></RequireLogin>,
});
