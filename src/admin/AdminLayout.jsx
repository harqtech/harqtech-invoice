import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import {
  IconCard,
  IconChart,
  IconChat,
  IconCustomers,
  IconDashboard,
  IconLogout,
  IconMegaphone,
  IconSettings,
  IconTemplates,
} from "../components/icons.jsx";
import { DJANGO_ADMIN_URL } from "./data.js";
import { isAdminUser } from "../lib.js";

const LINKS = [
  ["/admin", "Overview", IconDashboard, true],
  ["/admin/users", "Users and plans", IconCustomers],
  ["/admin/subscriptions", "Subscriptions", IconCard],
  ["/admin/templates", "Templates", IconTemplates],
  ["/admin/revenue", "Revenue", IconChart],
  ["/admin/ads", "Ads", IconMegaphone],
  ["/admin/support", "Support", IconChat],
  ["/admin/settings", "Site settings", IconSettings],
];

/** Admin shell from the design: white sidebar with an Admin chip, page on the right. Desktop layout. */
export default function AdminLayout() {
  const { user, business, logout } = useAuth();
  // Only admin emails (see ADMIN_EMAILS in lib.js) can open the admin area.
  if (!isAdminUser(user)) return <Navigate to="/app" replace />;

  return (
    <div className="flex min-h-screen bg-app">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-white px-4 py-5">
        <div className="flex flex-col items-start gap-2 px-1">
          <Link to="/admin">
            <img src="/logo.png" alt="Harqtech Invoice" className="h-[52px] w-auto" />
          </Link>
          <span className="chip chip-pro">Admin</span>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Admin">
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${isActive ? " on" : ""}`}
            >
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
          <div className="flex items-center justify-between gap-2 border-t border-line px-1 pt-4">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">
                {user?.full_name || "Admin"}
              </span>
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

      <main className="flex min-w-[760px] flex-1 flex-col gap-6 px-8 pb-10 pt-7">
        <p className="rounded-xl bg-[#FFF1CC] px-4 py-2.5 text-sm text-[#7A4B00] lg:hidden">
          The admin area is laid out for desktop screens. Widen the window for
          the best view.
        </p>
        <Outlet />
      </main>
    </div>
  );
}
