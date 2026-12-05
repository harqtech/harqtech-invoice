import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import AuthShell from "../components/AuthShell.jsx";
import FieldError from "../components/FieldError.jsx";
import { ErrorNote } from "../components/ui.jsx";
import { CURRENCIES } from "../lib.js";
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
  const nav = useNavigate();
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
      // Send them to Sign in to confirm the details they just used.
      nav("/login", {
        replace: true,
        state: { registered: true, email: body.email },
      });
    } catch (e) {
      setErr(e);
      setBusy(false);
    }
  };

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
          <input
            className="in"
            type="password"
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
