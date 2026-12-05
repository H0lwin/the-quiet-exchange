import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { pageHead } from "@/lib/head";
import { AdminDashboard } from "@/components/market/admin-dashboard";
import { RequireLogin } from "@/components/market/bits";

export const Route = createFileRoute("/admin")({
  head: () => pageHead("Administration", "Marketplace administration panel."),
  component: () => <RequireLogin admin><AdminLayout /></RequireLogin>,
});

const adminLinks = [
  { to: "/admin", label: "Overview" },
  { to: "/admin/products", label: "Products" },
  { to: "/admin/orders", label: "Orders" },
  { to: "/admin/categories", label: "Categories" },
  { to: "/admin/payments", label: "Payment wallets" },
  { to: "/admin/income", label: "Income" },
  { to: "/admin/notices", label: "Notices" },
  { to: "/admin/users", label: "Users" },
  { to: "/admin/support", label: "Support" },
  { to: "/admin/transactions", label: "Transactions" },
  { to: "/admin/broadcast", label: "Broadcast" },
  { to: "/admin/content", label: "Content" },
  { to: "/admin/branding", label: "Settings" },
] as const;

function AdminLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const isOverview = pathname === "/admin";
  const activeTo = adminLinks.find((link) => link.to === "/admin" ? isOverview : pathname.startsWith(link.to))?.to ?? "/admin";
  return (
    <div className="space-y-3">
      <div className="sm:hidden">
        <label className="lbl" htmlFor="admin-section">Admin section</label>
        <select id="admin-section" className="inp w-full" value={activeTo} onChange={(event) => navigate({ to: event.target.value })}>
          {adminLinks.map((link) => <option key={link.to} value={link.to}>{link.label}</option>)}
        </select>
      </div>
      <nav className="hidden flex-wrap gap-1 border-b border-border pb-2 sm:flex">
        {adminLinks.map((link) => {
          const active = link.to === "/admin" ? isOverview : pathname.startsWith(link.to);
          return <Link key={link.to} to={link.to} className={`btn btn-sm ${active ? "btn-primary" : ""}`}>{link.label}</Link>;
        })}
      </nav>
      {isOverview ? <AdminDashboard /> : <Outlet />}
    </div>
  );
}
