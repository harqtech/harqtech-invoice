import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { mailboxFor } from "../lib.js";
import AuthShell from "./AuthShell.jsx";
import { IconMail } from "./icons.jsx";
import { ErrorNote, Notice } from "./ui.jsx";

/**
 * Stands in front of the whole app (App.jsx, Protected) until the account's
 * email is verified: nobody gets in without tapping the link. Coming back to
 * the tab checks again, so the app opens by itself once they have tapped it.
 */
export default function VerifyGate() {
  const { user, reload, logout } = useAuth();
  const navigate = useNavigate();
  const [st, setSt] = useState({ busy: "", sent: false, err: null, still: false });
  const box = mailboxFor(user?.email);

  useEffect(() => {
    if (!reload) return undefined;
    let last = Date.now();
    const recheck = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 5000) return;
      last = Date.now();
      reload().catch(() => {});
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [reload]);

  const resend = async () => {
    setSt({ busy: "send", sent: false, err: null, still: false });
    try {
      await request("/auth/resend-verification/", { method: "POST", as: "text" });
      setSt({ busy: "", sent: true, err: null, still: false });
    } catch (err) {
      setSt({ busy: "", sent: false, err, still: false });
    }
  };

  // "I've tapped the link": ask the server again. If it is verified now,
  // this screen goes away and the app opens.
  const check = async () => {
    setSt((s) => ({ ...s, busy: "check", err: null, still: false }));
    try {
      const me = await reload();
      setSt((s) => ({ ...s, busy: "", still: me?.is_email_verified === false }));
    } catch (err) {
      setSt((s) => ({ ...s, busy: "", err }));
    }
  };

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AuthShell
      heading="One last step."
      text="Verifying your email keeps your account safe and makes sure invoices and receipts reach you."
      mobileText="Verify your email to open your account."
      title="Verify your email"
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <span className="mail-pop grid h-[72px] w-[72px] place-items-center rounded-full bg-sky-tint text-sky-deep">
          <IconMail size={32} />
        </span>
        <p className="text-[15px] leading-relaxed text-ink-muted" role="status">
          Your account opens once your email is verified. We sent a link to{" "}
          <b className="font-semibold text-ink [overflow-wrap:anywhere]">{user?.email}</b>: open
          the email and tap the link.
        </p>
        <div className="flex w-full flex-col gap-3">
          {box && (
            <a href={box.href} target="_blank" rel="noreferrer" className="btn btn-p btn-lg w-full">
              Open {box.name}
            </a>
          )}
          <button
            type="button"
            className={`btn btn-lg w-full${box ? "" : " btn-p"}`}
            onClick={check}
            disabled={Boolean(st.busy)}
          >
            {st.busy === "check" ? "Checking…" : "I've tapped the link"}
          </button>
          <button
            type="button"
            className="btn btn-lg w-full"
            onClick={resend}
            disabled={Boolean(st.busy) || st.sent}
          >
            {st.busy === "send" ? "Sending…" : st.sent ? "New link sent" : "Send the link again"}
          </button>
        </div>
        {st.still && (
          <ErrorNote>
            Your email is not verified yet. Tap the link in the newest email we sent, then try again.
          </ErrorNote>
        )}
        <Notice>{st.sent ? `We sent a new link to ${user?.email}. Check your inbox and spam folder.` : ""}</Notice>
        <ErrorNote error={st.err} />
        <p className="text-sm leading-relaxed text-ink-muted">
          Wrong email address?{" "}
          <button type="button" onClick={signOut} className="font-semibold text-sky-deep underline">
            Sign out
          </button>{" "}
          and create the account again.
        </p>
      </div>
    </AuthShell>
  );
}
