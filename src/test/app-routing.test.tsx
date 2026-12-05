import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches every admin page that is linked from the admin navigation", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const paths = [
      "/admin",
      "/admin/products",
      "/admin/products/new",
      "/admin/products/L10423/edit",
      "/admin/orders",
      "/admin/categories",
      "/admin/payments",
      "/admin/income",
      "/admin/notices",
      "/admin/users",
      "/admin/support",
      "/admin/transactions",
      "/admin/broadcast",
      "/admin/content",
      "/admin/branding",
    ];

    for (const path of paths) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId, path).not.toBe(rootRouteId);
      expect(matches.at(-1)?.pathname, path).toBe(path);
    }
  });
});
