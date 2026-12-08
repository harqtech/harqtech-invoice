import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { isAdminUser, planCodeOf } from "../lib.js";
import { usePageFade } from "../motion.js";
import BusinessSetup from "./BusinessSetup.jsx";
import { ThemeSwitch } from "./ThemeToggle.jsx";
import VerifyEmailBanner from "./VerifyEmailBanner.jsx";
import { BurgerIcon } from "./MobileDrawer.jsx";
import {
  IconCustomers,
  IconDashboard,
  IconHelp,
  IconInvoice,
  IconList,
  IconLogout,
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
  ["/app/support", "Help & feedback", IconHelp, false],
];

// Phone tab bar from the mobile design. Everything else lives in the menu.
const TABS = [
  ["/app", "Home", IconDashboard, true],
  ["/app/invoices", "Invoices", IconList, false],
  ["/app/customers", "Customers", IconCustomers, false],
  ["/app/settings", "Settings", IconSettings, false],
];

const planName = (code) => `${code[0].toUpperCase()}${code.slice(1)} plan`;

/**
 * Signed-in shell.
 * Desktop (lg+): white sidebar on the left, page on the right.
 * Phone/tablet: navy top bar with a menu sheet, and a tab bar at the bottom.
 */
export default function AppLayout() {
  const { user, business, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const plan = planCodeOf(user);
  // Editors have their own action bar at the bottom on phones, so no tab bar there.
  const inEditor = /^\/app\/(invoices|receipts)\/[^/]+\/?$/.test(pathname);
  // Each page fades in when you move between them; the sidebar stays still.
  const mainRef = useRef(null);
  usePageFade(mainRef, pathname);

  // Close the phone menu whenever the page changes.
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOpen(false);
  }

  // While the phone menu is open: Escape closes it and the page behind stays put.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const signOut = async () => {
    await logout();
    nav("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-app lg:flex-row">
      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-navy px-4 text-white lg:hidden">
        <Link
          to="/app"
          className="inline-flex rounded-[10px] bg-white px-3 py-1.5"
        >
          <img
            src="/logo.png"
            alt="Harqtech Invoice"
            className="h-[30px] w-auto"
          />
        </Link>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-[10px] text-white hover:bg-white/10"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="app-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <BurgerIcon open={open} />
        </button>
      </header>

      {/* Phone / tablet: dimmed, blurred backdrop behind the menu; tap it to close. */}
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={`fixed inset-x-0 bottom-0 top-16 z-[25] bg-navy/45 backdrop-blur-[3px] transition-opacity ease-out motion-reduce:transition-none lg:hidden ${
          open ? "opacity-100 duration-[750ms]" : "pointer-events-none opacity-0 duration-500"
        }`}
      />

      <aside
        id="app-menu"
        // Phone / tablet: glides in from the right (800ms) and back out (600ms). Desktop: fixed sidebar.
        className={`fixed bottom-0 right-0 top-16 z-30 flex w-[min(86vw,340px)] flex-col gap-6 overflow-y-auto bg-surface px-4 py-5 shadow-[-30px_0_80px_-20px_rgba(16,24,40,0.45)] transition-[transform,visibility] max-lg:rounded-bl-3xl motion-reduce:transition-none ${
          open
            ? "visible translate-x-0 duration-[800ms] ease-[cubic-bezier(0.3,0.15,0.15,1)]"
            : "invisible translate-x-[104%] duration-[600ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
        } lg:visible lg:sticky lg:inset-auto lg:top-0 lg:z-auto lg:h-screen lg:w-[248px] lg:shrink-0 lg:translate-x-0 lg:border-r lg:border-line lg:shadow-none lg:transition-none`}
      >
        <Link
          to="/app"
          // Dark mode: the navy logo sits on a white tile so it stays readable.
          className="hidden px-1 lg:block dark:w-fit dark:rounded-xl dark:bg-white dark:px-3 dark:py-1.5"
        >
          <img
            src="/logo.png"
            alt="Harqtech Invoice"
            className="h-[52px] w-auto dark:h-[40px]"
          />
        </Link>

        <nav className="flex flex-col gap-1" aria-label="Main">
          {LINKS.map(([to, label, Icon, end], i) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              // Phones: links follow the panel one after another.
              style={{ transitionDelay: open ? `${260 + i * 65}ms` : "0ms" }}
              className={({ isActive }) =>
                `nav-link max-lg:py-3 max-lg:text-base max-lg:transition-[opacity,transform,background-color] max-lg:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  open ? "max-lg:duration-[850ms]" : "max-lg:translate-x-9 max-lg:opacity-0 max-lg:duration-300"
                }${isActive ? " on" : ""}`
              }
            >
              <Icon />
              {label}
            </NavLink>
          ))}
          {isAdminUser(user) && (
            <NavLink
              to="/admin"
              onClick={() => setOpen(false)}
              className="nav-link mt-2 border-t border-line pt-3 max-lg:py-3 max-lg:text-base"
            >
              <IconSettings />
              Admin
              <span className="chip chip-pro ml-auto !px-2 !py-0.5 !text-[11px]">Staff</span>
            </NavLink>
          )}
        </nav>

        <div className="mt-auto flex flex-col gap-4">
          {plan !== "pro" && (
            <div className="flex flex-col gap-2 rounded-[14px] bg-sky-tint p-4">
              <span className="text-sm font-semibold text-navy-ink">
                {user?.plan?.name ? `${user.plan.name} plan` : planName(plan)}
              </span>
              <span className="text-[13px] leading-snug text-ink-muted">
                {plan === "free"
                  ? "Unlock premium templates and remove the Harqtech footer."
                  : "Upgrade to Pro for unlimited documents and more business profiles."}
              </span>
              <Link
                to="/pricing"
                className="btn btn-p h-10 text-sm max-lg:h-12"
              >
                Upgrade
              </Link>
            </div>
          )}
          <ThemeSwitch className="max-lg:py-3 max-lg:text-base" />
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

      <main ref={mainRef} className="relative flex min-w-0 flex-1 flex-col gap-6 px-4 pb-28 pt-6 sm:px-8 sm:pt-7 lg:pb-10">
        <VerifyEmailBanner />
        {business?.is_read_only && String(business.is_read_only) !== "false" && (
          <p className="rounded-xl bg-warn-bg px-4 py-2.5 text-sm text-warn">
            This business is read-only on your current plan.{" "}
            <Link to="/pricing" className="font-semibold underline">
              Upgrade to edit it.
            </Link>
          </p>
        )}
        {business ? (
          <Outlet />
        ) : isAdminUser(user) ? (
          // Admin accounts often have no business; send them to the admin area.
          <Navigate to="/admin" replace />
        ) : (
          <BusinessSetup />
        )}
      </main>

      {/* Phone / tablet tab bar */}
      <nav
        aria-label="Shortcuts"
        className={`${inEditor ? "hidden" : "flex"} fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[max(6px,env(safe-area-inset-bottom))] lg:hidden`}
      >
        {TABS.map(([to, label, Icon, end]) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold no-underline ${
                isActive ? "text-sky-deep" : "text-ink-muted"
              }`
            }
          >
            <Icon size={22} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
