import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { session } from "../api.js";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote } from "../components/ui.jsx";

function errorText(err) {
  if (!err) return null;
  if (err.code === "no_active_account") return "Wrong email or password.";
  if (err.code === "throttled")
    return "Too many attempts. Wait a minute and try again.";
  return err.message;
}

/** Admin sign in (/admin/login). Signing in here always opens the admin area. */
export default function AdminSignIn() {
  const { user, login, logout } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [f, setF] = useState({ email: "", password: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const goAdmin = () => {
    session.setAdmin(true);
    nav(
      from?.pathname?.startsWith("/admin") ? `${from.pathname}${from.search || ""}` : "/admin",
      { replace: true },
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(f.email.trim(), f.password);
      goAdmin();
    } catch (e2) {
      setErr(e2);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      heading="Harqtech admin"
      text="Users, plans, subscriptions, revenue and templates in one place."
      mobileText="Sign in to manage Harqtech Invoice."
      points={[
        "See sign ups, subscribers and revenue",
        "Manage users, plans and templates",
        "Answer support tickets",
      ]}
      title="Admin sign in"
      subtitle="Use your admin email and password."
    >
      {user ? (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] text-ink-muted">
            You are signed in as{" "}
            <strong className="text-ink">{user.email}</strong>.
          </p>
          <button type="button" className="btn btn-p btn-lg w-full" onClick={goAdmin}>
            Continue to admin
          </button>
          <button type="button" className="btn w-full" onClick={logout}>
            Use a different account
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-[18px]">
          <label className="lbl">
            Email
            <input
              className="in"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="admin@business.com"
              required
              autoFocus
              value={f.email}
              onChange={set("email")}
            />
            <FieldError error={err} name="email" />
          </label>
          <label className="lbl">
            Password
            <input
              className="in"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              value={f.password}
              onChange={set("password")}
            />
            <FieldError error={err} name="password" />
          </label>
          <ErrorNote error={err}>{errorText(err)}</ErrorNote>
          <button type="submit" className="btn btn-p btn-lg w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to admin"}
          </button>
        </form>
      )}
      <p className="text-center text-[15px] text-ink-muted">
        Not an admin?{" "}
        <Link to="/login" className="font-semibold text-sky-deep">
          Go to the app sign in
        </Link>
      </p>
    </AuthShell>
  );
}
