import { useEffect, useState } from "react";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { mailboxFor } from "../lib.js";
import { IconMail } from "./icons.jsx";

/**
 * Shown in the app until the account's email is verified: where the link
 * went, a button to send a new one, and a shortcut to their mailbox.
 * Coming back to the tab re-checks, so it disappears once they have tapped
 * the link in their email.
 */
export default function VerifyEmailBanner() {
  const { user, reload } = useAuth();
  const [st, setSt] = useState({ busy: false, sent: false, err: null });
  const unverified = Boolean(user) && user.is_email_verified === false;

  useEffect(() => {
    if (!unverified || !reload) return undefined;
    let last = Date.now();
    const recheck = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 15000) return;
      last = Date.now();
      reload().catch(() => {});
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [unverified, reload]);

  if (!unverified) return null;
  const box = mailboxFor(user.email);

  const resend = async () => {
    setSt({ busy: true, sent: false, err: null });
    try {
      await request("/auth/resend-verification/", { method: "POST", as: "text" });
      setSt({ busy: false, sent: true, err: null });
    } catch (err) {
      setSt({ busy: false, sent: false, err });
    }
  };

  return (
    <section
      // Phones: a full-width strip under the top bar (like the page headers). Desktop: a card.
      className="-mx-4 -mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-[#FDE68A] bg-[#FFF8E1] px-4 py-3.5 text-[#7A4B00] sm:-mx-8 sm:-mt-7 sm:px-8 lg:m-0 lg:rounded-2xl lg:border lg:px-5"
      aria-label="Verify your email"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#B45309]">
        <IconMail />
      </span>
      <p className="min-w-[220px] flex-1 text-sm leading-snug" role="status">
        <b className="font-semibold">Verify your email.</b>{" "}
        {st.sent
          ? `We sent a new link to ${user.email}. Check your inbox, and the spam folder too.`
          : st.err
            ? st.err.code === "throttled"
              ? "You asked for a lot of links. Wait a minute, then try again."
              : `We could not send the email: ${st.err.message}`
            : `We sent a link to ${user.email}. Tap it to confirm it's you and unlock sending invoices.`}
      </p>
      <span className="flex flex-wrap gap-2">
        {box && (
          <a href={box.href} target="_blank" rel="noreferrer" className="btn h-10 bg-white text-sm">
            Open {box.name}
          </a>
        )}
        <button type="button" className="btn h-10 bg-white text-sm" onClick={resend} disabled={st.busy}>
          {st.busy ? "Sending…" : st.sent ? "Send again" : "Resend email"}
        </button>
      </span>
    </section>
  );
}
