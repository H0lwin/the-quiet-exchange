import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { BrandingSection } from "@/components/market/admin-sections";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/branding")({
  head: () => pageHead("Settings", "Branding, accent colour and market statistics."),
  component: () => <RequireLogin admin><BrandingSection /></RequireLogin>,
});
