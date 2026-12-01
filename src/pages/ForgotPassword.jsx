import { useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote, Notice } from "../components/ui.jsx";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await request("/auth/forgot-password/", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });
      setSent(true);
    } catch (e) {
      // Never reveal whether an account exists: only show problems the
      // person can fix (bad email, too many tries, server down).
      if (e.status === 429 || e.code === "throttled") setErr(e);
      else if (e.status === 400 && e.details?.email) setErr(e);
      else if (!e.status || e.status >= 500) setErr(e);
      else setSent(true);
    } finally {
      setBusy(false);
    }
  };

  const msg =
    err &&
    (err.status === 429 || err.code === "throttled"
      ? "Too many attempts. Wait a minute and try again."
      : err.status >= 500 || !err.status
        ? "We could not send the link right now. Please try again."
        : err.message);

  return (
    <AuthShell
      heading="Locked out? It happens."
      text="Tell us the email you signed up with and we will send you a link to choose a new password."
      title="Forgot password"
      subtitle={
        sent ? undefined : "Enter your email and we will send a reset link."
      }
    >
      {sent ? (
        <div className="flex flex-col gap-5">
          <Notice>
            If an account exists for {email.trim() || "that email"}, we sent a
            link to reset your password. Check your inbox and spam folder.
          </Notice>
          <button
            type="button"
            className="btn btn-lg w-full"
            onClick={() => setSent(false)}
          >
            Use a different email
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
              autoComplete="email"
              placeholder="you@business.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <FieldError error={err} name="email" />
          </label>
          <ErrorNote error={err}>{msg}</ErrorNote>
          <button
            type="submit"
            className="btn btn-p btn-lg w-full"
            disabled={busy}
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
      <p className="text-center text-[15px] text-ink-muted">
        Remembered it?{" "}
        <Link to="/login" className="font-semibold text-sky-deep">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
