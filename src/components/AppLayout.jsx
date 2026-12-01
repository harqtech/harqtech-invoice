import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import {
  IconCustomers,
  IconDashboard,
  IconInvoice,
  IconList,
  IconLogout,
  IconMenu,
  IconReceipt,
  IconSettings,
  IconTemplates,
} from "./icons.jsx";

const LINKS = [
  ["/app", "Dashboard", IconDashboard, true],
  ["/app/invoices/new", "New invoice", IconInvoice, true],
  ["/app/receipts/new", "New receipt", IconReceipt, true],
  ["/app/invoices", "Invoices", IconList, true],
  ["/app/receipts", "Receipts", IconReceipt, true],
  ["/app/customers", "Customers", IconCustomers, false],
  ["/app/templates", "Templates", IconTemplates, false],
  ["/app/settings", "Settings", IconSettings, false],
];

const planName = (p) =>
  p ? `${String(p)[0].toUpperCase()}${String(p).slice(1)} plan` : "Free plan";

/** Signed-in shell from the design: white sidebar on the left, page on the right. */
export default function AppLayout() {
  const { user, business, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const plan = String(user?.plan || "free").toLowerCase();

  const signOut = async () => {
    await logout();
    nav("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-app lg:flex-row">
      {/* Phone / tablet top bar */}
      <div className="flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <Link to="/app">
          <img src="/logo.png" alt="Harqtech Invoice" className="h-10 w-auto" />
        </Link>
        <button
          type="button"
          className="btn h-11 w-11 !px-0"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <IconMenu />
        </button>
      </div>

      <aside
        className={`${open ? "flex" : "hidden"} w-full shrink-0 flex-col gap-6 border-b border-line bg-white px-4 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[248px] lg:border-b-0 lg:border-r`}
      >
        <Link to="/app" className="hidden px-1 lg:block">
          <img src="/logo.png" alt="Harqtech Invoice" className="h-[52px] w-auto" />
        </Link>

        <nav className="flex flex-col gap-1" aria-label="Main">
          {LINKS.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `nav-link${isActive ? " on" : ""}`}
            >
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-4">
          {plan !== "pro" && (
            <div className="flex flex-col gap-2 rounded-[14px] bg-sky-tint p-4">
              <span className="text-sm font-semibold text-navy">
                {planName(user?.plan)}
              </span>
              <span className="text-[13px] leading-snug text-ink-muted">
                {plan === "free"
                  ? "Unlock premium templates and remove the Harqtech footer."
                  : "Upgrade to Pro for unlimited documents and more business profiles."}
              </span>
              <Link to="/pricing" className="btn btn-p h-10 text-sm">
                Upgrade
              </Link>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-line px-1 pt-4">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">
                {business?.name || user?.full_name || "Your business"}
              </span>
              <span className="truncate text-xs text-ink-muted">
                {user?.email}
              </span>
            </div>
            <button
              type="button"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-ink-muted hover:bg-app"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
            >
              <IconLogout />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col gap-6 px-4 pb-10 pt-6 sm:px-8 sm:pt-7">
        {business?.is_read_only && String(business.is_read_only) !== "false" && (
          <p className="rounded-xl bg-[#FFF1CC] px-4 py-2.5 text-sm text-[#7A4B00]">
            This business is read-only on your current plan.{" "}
            <Link to="/pricing" className="font-semibold underline">
              Upgrade to edit it.
            </Link>
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
