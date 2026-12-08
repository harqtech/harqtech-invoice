import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./AuthContext.jsx";
import { isAdminUser } from "./lib.js";
import Landing from "./components/Landing.jsx";
import ThemeProvider from "./components/ThemeProvider.jsx";

// Every page except the landing page loads on first visit to it, so the first
// download stays small. After a new deploy an open tab may ask for a page file
// that no longer exists: reload once to pick up the new version.
function lazyPage(load) {
  const KEY = "hq_chunk_reload";
  return lazy(() =>
    load()
      .then((m) => {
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
      }),
  );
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

/** Signed-out visitors go to sign in, remembering where they were headed. */
function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  return user ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace state={{ from: location }} />
  );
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

export default function App() {
  return (
    <BrowserRouter>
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

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
