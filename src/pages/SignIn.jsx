import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote, Notice } from "../components/ui.jsx";
import { isAdminUser } from "../lib.js";
import { usePageMeta } from "../usePageMeta.js";

function errorText(err) {
  if (!err) return null;
  if (err.code === "no_active_account") return "Wrong email or password.";
  if (err.code === "throttled")
    return "Too many attempts. Wait a minute and try again.";
  if (err.code === "email_not_verified")
    return "Please verify your email first. Check your inbox for the verification link.";
  return err.message;
}

export default function SignIn() {
  usePageMeta("Sign in", "Sign in to Harqtech Invoice to manage your invoices, receipts and customers.", "/login");
  const { login } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  // Coming straight from sign-up: show a note and fill in the email they used.
  const justRegistered = Boolean(location.state?.registered);
  const [f, setF] = useState({
    email: location.state?.email || "",
    password: "",
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const me = await login(f.email.trim(), f.password);
      const from = location.state?.from;
      const to = from?.pathname
        ? `${from.pathname}${from.search || ""}${from.hash || ""}`
        : isAdminUser(me)
          ? "/admin"
          : "/app";
      nav(to, { replace: true });
    } catch (e) {
      setErr(e);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      heading="Welcome back. Your invoices are waiting."
      text="Pick up where you left off, check what has been paid and send your next invoice in seconds."
      mobileText="Sign in to see your invoices and send the next one."
      points={[
        "See what is paid, pending and overdue",
        "Reuse saved customers and drafts",
        "Download clean PDFs in one click",
      ]}
      title="Sign in"
      subtitle="Enter your details to open your account."
    >
      {justRegistered && !err && (
        <Notice>
          Your account is ready. Sign in with the email and password you just
          used to confirm them.
        </Notice>
      )}
      <form onSubmit={submit} className="flex flex-col gap-[18px]">
        <label className="lbl">
          Email
          <input
            className="in"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@business.com"
            required
            value={f.email}
            onChange={set("email")}
          />
          <FieldError error={err} name="email" />
        </label>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="signin-password"
              className="text-sm font-semibold text-ink-mid"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-sm font-semibold text-sky-deep"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="signin-password"
            className="in"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            autoFocus={justRegistered}
            value={f.password}
            onChange={set("password")}
          />
          <FieldError error={err} name="password" />
        </div>

        <ErrorNote error={err}>{errorText(err)}</ErrorNote>

        <button
          type="submit"
          className="btn btn-p btn-lg w-full"
          disabled={busy}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="text-center text-[15px] text-ink-muted">
        New to Harqtech?{" "}
        <Link to="/register" className="font-semibold text-sky-deep">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
