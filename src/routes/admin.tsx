import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { pageHead } from "@/lib/head";
import { AdminDashboard } from "@/components/market/admin-dashboard";
import { RequireLogin } from "@/components/market/bits";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration", "Marketplace administration panel."),
  component: () => <RequireLogin admin><AdminLayout /></RequireLogin>,
});

function AdminLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isOverview = pathname === "/admin";
  return (
    <div className="space-y-3">
      <nav className="flex flex-wrap gap-1 border-b border-border pb-2">
        <Link to="/admin" className={`btn btn-sm ${isOverview ? "btn-primary" : ""}`}>Overview</Link>
        <Link to="/admin/products" className={`btn btn-sm ${pathname.startsWith("/admin/products") ? "btn-primary" : ""}`}>Products</Link>
        <Link to="/admin/categories" className={`btn btn-sm ${pathname.startsWith("/admin/categories") ? "btn-primary" : ""}`}>Categories</Link>
        <Link to="/admin/payments" className={`btn btn-sm ${pathname.startsWith("/admin/payments") ? "btn-primary" : ""}`}>Payment wallets</Link>
        <Link to="/admin/income" className={`btn btn-sm ${pathname.startsWith("/admin/income") ? "btn-primary" : ""}`}>Income</Link>
        <Link to="/admin/notices" className={`btn btn-sm ${pathname.startsWith("/admin/notices") ? "btn-primary" : ""}`}>Notices</Link>
      </nav>
      {isOverview ? <AdminDashboard /> : <Outlet />}
    </div>
  );
}
