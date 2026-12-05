import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote, Notice } from "../components/ui.jsx";
import { request } from "../api.js";
import { isAdminUser, mailboxFor } from "../lib.js";
import { SITE } from "../site.js";
import { usePageMeta } from "../usePageMeta.js";
import PasswordInput from "../components/PasswordInput.jsx";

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
          used. Don&apos;t forget to tap the verification link we emailed to{" "}
          {location.state?.email || "you"}.
        </Notice>
      )}
      {err?.code === "email_not_verified" && <ResendLink email={f.email.trim()} />}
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
          <PasswordInput
            id="signin-password"
            className="in"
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

/**
 * Signing in was refused because the email is not verified yet: send a new
 * link to that address (the server answers the same whether or not the
 * address has an account).
 */
function ResendLink({ email }) {
  const [st, setSt] = useState("idle"); // idle | busy | sent | failed
  const box = mailboxFor(email);
  const resend = async () => {
    setSt("busy");
    try {
      await request("/auth/resend-verification/", {
        method: "POST",
        body: { email },
        auth: false,
        as: "text",
      });
      setSt("sent");
    } catch {
      setSt("failed");
    }
  };
  if (st === "sent")
    return (
      <Notice>
        If {email} has an account, a new verification link is on its way. Check
        your inbox and spam folder
        {box && (
          <>
            {" "}
            (
            <a href={box.href} target="_blank" rel="noreferrer" className="font-semibold underline">
              open {box.name}
            </a>
            )
          </>
        )}
        , tap the link, then sign in.
      </Notice>
    );
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-sky-tint px-4 py-3 text-sm text-sky-deep">
      <span>Didn&apos;t get the email, or the link expired?</span>
      <button
        type="button"
        className="btn h-10 self-start bg-white text-sm"
        onClick={resend}
        disabled={st === "busy" || !email}
      >
        {st === "busy" ? "Sending…" : "Send a new verification link"}
      </button>
      {st === "failed" && (
        <span className="text-[#A4201A]">
          We could not send a new link from here. Write to{" "}
          <a href={`mailto:${SITE.email}`} className="font-semibold underline">
            {SITE.email}
          </a>{" "}
          and we will verify you.
        </span>
      )}
    </div>
  );
}
