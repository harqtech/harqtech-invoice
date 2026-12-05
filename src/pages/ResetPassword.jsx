import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { request } from "../api.js";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote, Notice } from "../components/ui.jsx";
import PasswordInput from "../components/PasswordInput.jsx";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const uid = params.get("uid") || "";
  const token = params.get("token") || "";
  const [f, setF] = useState({ password: "", confirm: "" });
  const [err, setErr] = useState(null);
  const [mismatch, setMismatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    setMismatch(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (f.password !== f.confirm) {
      setMismatch(true);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await request("/auth/reset-password/", {
        method: "POST",
        body: { uid, token, password: f.password },
        auth: false,
      });
      setDone(true);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const badLink = !!(err?.details?.uid || err?.details?.token);
  const msg =
    err &&
    (badLink
      ? "This reset link is invalid or has expired. Request a new one."
      : err.code === "throttled"
        ? "Too many attempts. Wait a minute and try again."
        : err.message);

  let body;
  if (!uid || !token) {
    body = (
      <div className="flex flex-col gap-5">
        <ErrorNote>
          This reset link is incomplete. Open the link from your email again, or
          request a new one.
        </ErrorNote>
        <Link to="/forgot-password" className="btn btn-p btn-lg w-full">
          Request a new link
        </Link>
      </div>
    );
  } else if (done) {
    body = (
      <div className="flex flex-col gap-5">
        <Notice>Your password has been changed. You can sign in now.</Notice>
        <Link to="/login" className="btn btn-p btn-lg w-full">
          Sign in
        </Link>
      </div>
    );
  } else {
    body = (
      <form onSubmit={submit} className="flex flex-col gap-[18px]">
        <label className="lbl">
          New password
          <PasswordInput
            className="in"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            aria-describedby="reset-password-hint"
            value={f.password}
            onChange={set("password")}
          />
          <span
            id="reset-password-hint"
            className="text-[13px] font-normal text-ink-muted"
          >
            Use 8 or more characters with a number.
          </span>
          <FieldError error={err} name="password" />
        </label>
        <label className="lbl">
          Confirm new password
          <PasswordInput
            className="in"
            name="confirm"
            autoComplete="new-password"
            placeholder="Type it again"
            minLength={8}
            required
            aria-invalid={mismatch || undefined}
            value={f.confirm}
            onChange={set("confirm")}
          />
          {mismatch && (
            <span className="text-xs font-normal text-[#A4201A]">
              The passwords do not match.
            </span>
          )}
        </label>
        <ErrorNote error={err}>{msg}</ErrorNote>
        {badLink && (
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-sky-deep"
          >
            Request a new reset link
          </Link>
        )}
        <button
          type="submit"
          className="btn btn-p btn-lg w-full"
          disabled={busy}
        >
          {busy ? "Saving…" : "Set new password"}
        </button>
      </form>
    );
  }

  return (
    <AuthShell
      heading="Choose a new password."
      text="Pick something you have not used before. You will use it the next time you sign in."
      title="Reset password"
      subtitle={done ? undefined : "Enter your new password below."}
    >
      {body}
      <p className="text-center text-[15px] text-ink-muted">
        <Link to="/login" className="font-semibold text-sky-deep">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
