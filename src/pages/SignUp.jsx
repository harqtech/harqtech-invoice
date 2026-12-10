import { useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { IconMail } from "../components/icons.jsx";
import PasswordInput from "../components/PasswordInput.jsx";
import { ErrorNote } from "../components/ui.jsx";
import { CURRENCIES, mailboxFor } from "../lib.js";
import { usePageMeta } from "../usePageMeta.js";

// ISO 3166-1 alpha-2 code, name, and the usual currency (only used to
// pre-select the currency when it is one we support).
const COUNTRIES = [
  ["NG", "Nigeria", "NGN"],
  ["GH", "Ghana", "GHS"],
  ["KE", "Kenya", "KES"],
  ["ZA", "South Africa", "ZAR"],
  ["UG", "Uganda", ""],
  ["TZ", "Tanzania", ""],
  ["RW", "Rwanda", ""],
  ["CM", "Cameroon", ""],
  ["SN", "Senegal", ""],
  ["EG", "Egypt", ""],
  ["IN", "India", "INR"],
  ["AE", "United Arab Emirates", ""],
  ["US", "United States", "USD"],
  ["CA", "Canada", ""],
  ["GB", "United Kingdom", "GBP"],
  ["IE", "Ireland", "EUR"],
  ["DE", "Germany", "EUR"],
  ["FR", "France", "EUR"],
  ["NL", "Netherlands", "EUR"],
  ["ES", "Spain", "EUR"],
  ["IT", "Italy", "EUR"],
  ["AU", "Australia", ""],
];

function errorText(err) {
  if (!err) return null;
  if (err.code === "throttled")
    return "Too many attempts. Wait a minute and try again.";
  return err.message;
}

export default function SignUp() {
  usePageMeta("Create a free account", "Create a free Harqtech Invoice account to save customers, keep your invoices and track payments.", "/register");
  const { register } = useAuth();
  // The address we just emailed a verification link to (shows "Check your email").
  const [sent, setSent] = useState("");
  const [f, setF] = useState({
    full_name: "",
    business_name: "",
    email: "",
    password: "",
    country: "NG",
    default_currency: "NGN",
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const setCountry = (e) => {
    const code = e.target.value;
    const match = COUNTRIES.find((c) => c[0] === code)?.[2];
    setF({
      ...f,
      country: code,
      default_currency:
        match && CURRENCIES.some((c) => c.code === match)
          ? match
          : f.default_currency,
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const body = {
        full_name: f.full_name.trim(),
        email: f.email.trim(),
        password: f.password,
        country: f.country,
        default_currency: f.default_currency,
      };
      if (f.business_name.trim()) body.business_name = f.business_name.trim();
      await register(body);
      // The server emails a verification link; tell them where it went.
      setSent(body.email);
      setBusy(false);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setErr(e);
      setBusy(false);
    }
  };

  if (sent) return <CheckEmail email={sent} />;

  return (
    <AuthShell
      heading="Start invoicing in minutes."
      mobileText="Free to start. No card needed."
      points={[
        "Free to start, no card needed",
        "Invoices and receipts in any currency",
        "Save customers, drafts and history",
        "Download clean PDFs in one click",
      ]}
      title="Create your account"
      subtitle="It takes less than a minute."
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="lbl">
          Full name
          <input
            className="in"
            type="text"
            name="full_name"
            autoComplete="name"
            placeholder="Your name"
            maxLength={150}
            required
            value={f.full_name}
            onChange={set("full_name")}
          />
          <FieldError error={err} name="full_name" />
        </label>
        <label className="lbl">
          Business name
          <input
            className="in"
            type="text"
            name="business_name"
            autoComplete="organization"
            placeholder="Your business"
            maxLength={150}
            value={f.business_name}
            onChange={set("business_name")}
          />
          <FieldError error={err} name="business_name" />
        </label>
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
        <label className="lbl">
          Password
          <PasswordInput
            className="in"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            required
            aria-describedby="signup-password-hint"
            value={f.password}
            onChange={set("password")}
          />
          <span
            id="signup-password-hint"
            className="text-[13px] font-normal text-ink-muted"
          >
            Use 8 or more characters with a number.
          </span>
          <FieldError error={err} name="password" />
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="lbl">
            Country
            <select
              className="in"
              name="country"
              autoComplete="country"
              value={f.country}
              onChange={setCountry}
            >
              {COUNTRIES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
            <FieldError error={err} name="country" />
          </label>
          <label className="lbl">
            Currency
            <select
              className="in"
              name="default_currency"
              value={f.default_currency}
              onChange={set("default_currency")}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
            <FieldError error={err} name="default_currency" />
          </label>
        </div>

        <ErrorNote error={err}>{errorText(err)}</ErrorNote>

        <button
          type="submit"
          className="btn btn-p btn-lg w-full"
          disabled={busy}
        >
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="text-center text-[15px] text-ink-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-sky-deep">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

/**
 * After sign-up: the verification link is on its way to `email`. There is
 * no way on from here except the link: the account only opens once the
 * email is verified (the app checks again at sign-in).
 */
function CheckEmail({ email }) {
  const box = mailboxFor(email);
  const [again, setAgain] = useState("idle"); // idle | busy | sent | failed
  const sendAgain = async () => {
    setAgain("busy");
    try {
      await request("/auth/resend-verification/", {
        method: "POST",
        body: { email },
        auth: false,
        as: "text",
      });
      setAgain("sent");
    } catch {
      setAgain("failed");
    }
  };
  return (
    <AuthShell
      heading="One last step."
      text="Verifying your email keeps your account safe and makes sure invoices and receipts reach you."
      mobileText="We just need to check the email is yours."
      title="Check your email"
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <span className="mail-pop grid h-[72px] w-[72px] place-items-center rounded-full bg-sky-tint text-sky-deep">
          <IconMail size={32} />
        </span>
        <p className="text-[15px] leading-relaxed text-ink-muted" role="status">
          We sent a verification link to{" "}
          <b className="font-semibold text-ink [overflow-wrap:anywhere]">{email}</b>. Open the
          email and tap the link to confirm it&apos;s you.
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
            onClick={sendAgain}
            disabled={again === "busy" || again === "sent"}
          >
            {again === "busy" ? "Sending…" : again === "sent" ? "New link sent" : "Send the link again"}
          </button>
        </div>
        {again === "failed" && (
          <ErrorNote>We could not send a new link. Wait a minute and try again.</ErrorNote>
        )}
        <p className="text-sm leading-relaxed text-ink-muted">
          No email after a few minutes? Check your spam or promotions folder.
          After you tap the link in the email, you can{" "}
          <Link to="/login" replace state={{ registered: true, email }} className="font-semibold text-sky-deep underline">
            sign in
          </Link>
          .
        </p>
      </div>
    </AuthShell>
  );
}
