import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext.jsx";
import AppLayout from "./components/AppLayout.jsx";
import Landing from "./components/Landing.jsx";
import Guest from "./pages/Guest.jsx";
import SignIn from "./pages/SignIn.jsx";
import SignUp from "./pages/SignUp.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import Pricing from "./pages/Pricing.jsx";
import BillingCallback from "./pages/BillingCallback.jsx";
import Templates from "./pages/Templates.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Invoices from "./pages/Invoices.jsx";
import InvoiceEditor from "./pages/InvoiceEditor.jsx";
import Receipts from "./pages/Receipts.jsx";
import ReceiptEditor from "./pages/ReceiptEditor.jsx";
import Customers from "./pages/Customers.jsx";
import Settings from "./pages/Settings.jsx";
import AdminLayout from "./admin/AdminLayout.jsx";
import AdminSignIn from "./admin/AdminSignIn.jsx";
import AdminOverview from "./admin/pages/Overview.jsx";
import AdminUsers from "./admin/pages/Users.jsx";
import AdminSubscriptions from "./admin/pages/Subscriptions.jsx";
import AdminTemplates from "./admin/pages/Templates.jsx";
import AdminRevenue from "./admin/pages/Revenue.jsx";
import AdminAds from "./admin/pages/Ads.jsx";
import AdminSupport from "./admin/pages/Support.jsx";
import AdminSiteSettings from "./admin/pages/SiteSettings.jsx";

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

/** Admin pages: signed-out visitors go to the admin sign in. */
function AdminProtected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  return user ? (
    <Outlet />
  ) : (
    <Navigate to="/admin/login" replace state={{ from: location }} />
  );
}

/** Signed-in people skip the sign-in screens and go back where they were headed. */
function GuestOnly() {
  const { user, loading } = useAuth();
  const from = useLocation().state?.from;
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  const to = from?.pathname
    ? `${from.pathname}${from.search || ""}${from.hash || ""}`
    : "/app";
  return user ? <Navigate to={to} replace /> : <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/create" element={<Guest />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route element={<GuestOnly />}>
            <Route path="/login" element={<SignIn />} />
            <Route path="/register" element={<SignUp />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>

          <Route element={<Protected />}>
            <Route path="/billing/callback" element={<BillingCallback />} />
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="invoices" element={<Invoices />} />
              <Route path="invoices/new" element={<InvoiceEditor />} />
              <Route path="invoices/:id" element={<InvoiceEditor />} />
              <Route path="receipts" element={<Receipts />} />
              <Route path="receipts/new" element={<ReceiptEditor />} />
              <Route path="receipts/:id" element={<ReceiptEditor />} />
              <Route path="customers" element={<Customers />} />
              <Route path="templates" element={<Templates inApp />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>

          <Route path="/admin/login" element={<AdminSignIn />} />
          <Route element={<AdminProtected />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="subscriptions" element={<AdminSubscriptions />} />
              <Route path="templates" element={<AdminTemplates />} />
              <Route path="revenue" element={<AdminRevenue />} />
              <Route path="ads" element={<AdminAds />} />
              <Route path="support" element={<AdminSupport />} />
              <Route path="settings" element={<AdminSiteSettings />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
