import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { lazy, Suspense, useState } from "react";
import { AuthProvider, useAuth } from "./AuthContext.jsx";
import { isAdminUser } from "./lib.js";
import Landing from "./components/Landing.jsx";
import ThemeProvider from "./components/ThemeProvider.jsx";
import VerifyGate from "./components/VerifyGate.jsx";
import NotFound from "./pages/NotFound.jsx";

// Every page except the landing page loads on first visit to it, so the first
// download stays small. After a new deploy an open tab may ask for a page file
// that no longer exists: reload once to pick up the new version.
// Page.preload() fetches a page's code ahead; the page then draws at once,
// without "Loading…".
function lazyPage(load) {
  const KEY = "hq_chunk_reload";
  let loaded = null;
  const get = () =>
    load()
      .then((m) => {
        loaded = m.default;
        try {
          sessionStorage.removeItem(KEY);
        } catch {
          // Storage blocked: nothing to clear.
        }
        return m;
      })
      .catch((err) => {
        let reloaded = true;
        try {
          reloaded = sessionStorage.getItem(KEY) === "1";
          if (!reloaded) sessionStorage.setItem(KEY, "1");
        } catch {
          // Storage blocked: do not risk a reload loop.
        }
        if (reloaded) throw err;
        window.location.reload();
        return new Promise(() => {});
      });
  const Lazy = lazy(get);
  function Page(props) {
    // Chosen once, so the page never restarts when its code arrives.
    const [Shown] = useState(() => loaded || Lazy);
    return <Shown {...props} />;
  }
  Page.preload = () => get().catch(() => {});
  return Page;
}

const Guest = lazyPage(() => import("./pages/Guest.jsx"));
const SignIn = lazyPage(() => import("./pages/SignIn.jsx"));
const SignUp = lazyPage(() => import("./pages/SignUp.jsx"));
const ForgotPassword = lazyPage(() => import("./pages/ForgotPassword.jsx"));
const ResetPassword = lazyPage(() => import("./pages/ResetPassword.jsx"));
const VerifyEmail = lazyPage(() => import("./pages/VerifyEmail.jsx"));
const Pricing = lazyPage(() => import("./pages/Pricing.jsx"));
const BillingCallback = lazyPage(() => import("./pages/BillingCallback.jsx"));
const Templates = lazyPage(() => import("./pages/Templates.jsx"));
const About = lazyPage(() => import("./pages/info/About.jsx"));
const Contact = lazyPage(() => import("./pages/info/Contact.jsx"));
const Support = lazyPage(() => import("./pages/Support.jsx"));
const Privacy = lazyPage(() => import("./pages/info/Privacy.jsx"));
const Terms = lazyPage(() => import("./pages/info/Terms.jsx"));
const Refunds = lazyPage(() => import("./pages/info/Refunds.jsx"));
const Guides = lazyPage(() => import("./pages/guides/Guides.jsx"));
const Guide = lazyPage(() => import("./pages/guides/Guide.jsx"));
const AppLayout = lazyPage(() => import("./components/AppLayout.jsx"));
const Dashboard = lazyPage(() => import("./pages/Dashboard.jsx"));
const Invoices = lazyPage(() => import("./pages/Invoices.jsx"));
const InvoiceEditor = lazyPage(() => import("./pages/InvoiceEditor.jsx"));
const Receipts = lazyPage(() => import("./pages/Receipts.jsx"));
const ReceiptEditor = lazyPage(() => import("./pages/ReceiptEditor.jsx"));
const Customers = lazyPage(() => import("./pages/Customers.jsx"));
const Settings = lazyPage(() => import("./pages/Settings.jsx"));
const AdminLayout = lazyPage(() => import("./admin/AdminLayout.jsx"));
const AdminOverview = lazyPage(() => import("./admin/pages/Overview.jsx"));
const AdminUsers = lazyPage(() => import("./admin/pages/Users.jsx"));
const AdminSubscriptions = lazyPage(() => import("./admin/pages/Subscriptions.jsx"));
const AdminPayments = lazyPage(() => import("./admin/pages/Payments.jsx"));
const AdminPlans = lazyPage(() => import("./admin/pages/Plans.jsx"));
const AdminTemplates = lazyPage(() => import("./admin/pages/Templates.jsx"));
const AdminTemplateEditor = lazyPage(() => import("./admin/pages/TemplateEditor.jsx"));
const AdminDocuments = lazyPage(() => import("./admin/pages/Documents.jsx"));
const AdminWebhooks = lazyPage(() => import("./admin/pages/Webhooks.jsx"));
const AdminAuditLog = lazyPage(() => import("./admin/pages/AuditLog.jsx"));
const AdminAds = lazyPage(() => import("./admin/pages/Ads.jsx"));
const AdminSupport = lazyPage(() => import("./admin/pages/Support.jsx"));
const AdminSiteSettings = lazyPage(() => import("./admin/pages/SiteSettings.jsx"));

/** Shown while a page's code downloads (usually a fraction of a second). */
function PageLoading() {
  return (
    <p className="p-10 text-center text-sm text-ink-muted" role="status">
      Loading…
    </p>
  );
}

/** A lazy page with its own loading state, so layouts stay on screen. */
const page = (Page, props) => (
  <Suspense fallback={<PageLoading />}>
    <Page {...props} />
  </Suspense>
);

/**
 * Signed-out visitors go to sign in, remembering where they were headed.
 * Signed-in accounts whose email is not verified yet see only the "Verify
 * your email" screen: nobody uses the app before verifying (staff accounts
 * excepted, so the admin can never be locked out).
 */
function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.is_email_verified === false && !isAdminUser(user)) return <VerifyGate />;
  return <Outlet />;
}

/** Signed-in people skip the sign-in screens and go back where they were headed. */
function GuestOnly() {
  const { user, loading } = useAuth();
  const from = useLocation().state?.from;
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  const to = from?.pathname
    ? `${from.pathname}${from.search || ""}${from.hash || ""}`
    : isAdminUser(user)
      ? "/admin"
      : "/app";
  return user ? <Navigate to={to} replace /> : <Outlet />;
}

// Public pages the build also saves as finished HTML (see PUBLIC_PAGES in
// site.js). main.jsx fetches the visited one's code before the first draw, so
// the saved page is swapped for the live one in a single step.
const SAVED_PAGES = {
  "/create": Guest,
  "/pricing": Pricing,
  "/templates": Templates,
  "/about": About,
  "/contact": Contact,
  "/support": Support,
  "/privacy": Privacy,
  "/terms": Terms,
  "/refunds": Refunds,
  "/guides": Guides,
};

/** Fetches the code of the public page at `pathname` (nothing for other pages). */
function preloadPage(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const Page = SAVED_PAGES[path] || (path.startsWith("/guides/") ? Guide : null);
  return Page ? Page.preload() : Promise.resolve();
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
App.preloadPage = preloadPage;

/** Every page of the site; App adds the browser's address bar around it. */
export function AppRoutes() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/create" element={page(Guest)} />
          <Route path="/pricing" element={page(Pricing)} />
          <Route path="/templates" element={page(Templates)} />
          <Route path="/about" element={page(About)} />
          <Route path="/contact" element={page(Contact)} />
          <Route path="/support" element={page(Support)} />
          <Route path="/privacy" element={page(Privacy)} />
          <Route path="/terms" element={page(Terms)} />
          <Route path="/refunds" element={page(Refunds)} />
          <Route path="/guides" element={page(Guides)} />
          <Route path="/guides/:slug" element={page(Guide)} />
          <Route path="/verify-email" element={page(VerifyEmail)} />
          <Route path="/reset-password" element={page(ResetPassword)} />

          <Route element={<GuestOnly />}>
            <Route path="/login" element={page(SignIn)} />
            <Route path="/register" element={page(SignUp)} />
            <Route path="/forgot-password" element={page(ForgotPassword)} />
          </Route>

          <Route element={<Protected />}>
            <Route path="/billing/callback" element={page(BillingCallback)} />
            <Route path="/app" element={page(AppLayout)}>
              <Route index element={page(Dashboard)} />
              <Route path="invoices" element={page(Invoices)} />
              <Route path="invoices/new" element={page(InvoiceEditor)} />
              <Route path="invoices/:id" element={page(InvoiceEditor)} />
              <Route path="receipts" element={page(Receipts)} />
              <Route path="receipts/new" element={page(ReceiptEditor)} />
              <Route path="receipts/:id" element={page(ReceiptEditor)} />
              <Route path="customers" element={page(Customers)} />
              <Route path="templates" element={page(Templates, { inApp: true })} />
              <Route path="settings" element={page(Settings)} />
              <Route path="support" element={page(Support, { inApp: true })} />
            </Route>
          </Route>

          {/* Old admin sign-in link: everyone signs in on /login now. */}
          <Route path="/admin/login" element={<Navigate to="/login" replace />} />
          <Route element={<Protected />}>
            <Route path="/admin" element={page(AdminLayout)}>
              <Route index element={page(AdminOverview)} />
              <Route path="users" element={page(AdminUsers)} />
              <Route path="subscriptions" element={page(AdminSubscriptions)} />
              <Route path="payments" element={page(AdminPayments)} />
              <Route path="revenue" element={<Navigate to="/admin/payments" replace />} />
              <Route path="plans" element={page(AdminPlans)} />
              <Route path="templates" element={page(AdminTemplates)} />
              <Route path="templates/:id" element={page(AdminTemplateEditor)} />
              <Route path="documents" element={page(AdminDocuments)} />
              <Route path="webhooks" element={page(AdminWebhooks)} />
              <Route path="audit-log" element={page(AdminAuditLog)} />
              <Route path="ads" element={page(AdminAds)} />
              <Route path="support" element={page(AdminSupport)} />
              <Route path="settings" element={page(AdminSiteSettings)} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </ThemeProvider>
    </AuthProvider>
  );
}
