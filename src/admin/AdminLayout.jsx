import { useRef } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import {
  IconBolt,
  IconCard,
  IconChart,
  IconChat,
  IconCustomers,
  IconDashboard,
  IconHistory,
  IconInvoice,
  IconLayers,
  IconLogout,
  IconMegaphone,
  IconSettings,
  IconTemplates,
} from "../components/icons.jsx";
import { ThemeSwitch } from "../components/ThemeToggle.jsx";
import { DJANGO_ADMIN_URL } from "./data.js";
import { isAdminUser, isSuperuser } from "../lib.js";
import { usePageFade } from "../motion.js";

const LINKS = [
  ["/admin", "Analytics", IconDashboard, true],
  ["/admin/users", "Users", IconCustomers],
  ["/admin/subscriptions", "Subscriptions", IconCard],
  ["/admin/payments", "Payments", IconChart],
  ["/admin/plans", "Plans", IconLayers],
  ["/admin/templates", "Templates", IconTemplates],
  ["/admin/documents", "Invoices and receipts", IconInvoice],
  ["/admin/webhooks", "Webhook events", IconBolt],
  ["/admin/audit-log", "Audit log", IconHistory],
  ["/admin/ads", "Ads", IconMegaphone],
  ["/admin/support", "Feedback", IconChat],
  ["/admin/settings", "Site settings", IconSettings],
];

/** Admin shell: white sidebar with the role, page on the right. Desktop layout. */
export default function AdminLayout() {
  const { user, business, logout } = useAuth();
  const mainRef = useRef(null);
  usePageFade(mainRef, useLocation().pathname);
  // Staff only (is_staff from /auth/me/). The API checks every request too.
  if (!isAdminUser(user)) return <Navigate to="/app" replace />;
  const su = isSuperuser(user);

  return (
    <div className="flex min-h-screen bg-app">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-surface px-4 py-5">
        <div className="flex flex-col items-start gap-2 px-1">
          <Link to="/admin" className="dark:rounded-xl dark:bg-white dark:px-3 dark:py-1.5">
            <img src="/logo.png" alt="Harqtech Invoice" className="h-[52px] w-auto dark:h-[40px]" />
          </Link>
          <span
            className={`chip ${su ? "chip-pro" : "chip-biz"}`}
            title={su ? "You can view and change everything." : "You can view everything. Only superusers can change things."}
          >
            {su ? "Admin · superuser" : "Admin · staff (view only)"}
          </span>
        </div>

        <nav className="flex flex-col gap-0.5" aria-label="Admin">
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? " on" : ""}`}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-3">
          <a
            href={DJANGO_ADMIN_URL}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-sky-deep hover:underline"
          >
            Open Django admin ↗
          </a>
          {business && (
            <Link to="/app" className="btn w-full">
              Back to the app
            </Link>
          )}
          <ThemeSwitch />
          <div className="flex items-center justify-between gap-2 border-t border-line px-1 pt-4">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{user?.full_name || "Admin"}</span>
              <span className="truncate text-xs text-ink-muted">{user?.email}</span>
            </div>
            <button
              type="button"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-ink-muted hover:bg-app"
              aria-label="Sign out"
              title="Sign out"
              onClick={logout}
            >
              <IconLogout />
            </button>
          </div>
        </div>
      </aside>

      <main ref={mainRef} className="relative flex min-w-[760px] flex-1 flex-col gap-6 px-8 pb-10 pt-7">
        <p className="rounded-xl bg-warn-bg px-4 py-2.5 text-sm text-warn lg:hidden">
          The admin area is laid out for desktop screens. Widen the window for the best view.
        </p>
        <Outlet />
      </main>
    </div>
  );
}
