import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import FieldError from "../components/FieldError.jsx";

export default function Register() {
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

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await register(f);
      nav("/app/invoices/new");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const field = (k, label, type = "text", extra = {}) => (
    <div>
      <label className="label">{label}</label>
      <input
        type={type}
        className="field"
        value={f[k]}
        onChange={set(k)}
        {...extra}
      />
      <FieldError error={err} name={k} />
    </div>
  );

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <h1 className="font-display text-3xl font-extrabold">
        Create your account
      </h1>
      <form onSubmit={submit} className="card mt-6 space-y-4">
        {field("full_name", "Full name", "text", { required: true })}
        {field("business_name", "Business name")}
        {field("email", "Email", "email", { required: true })}
        {field("password", "Password", "password", {
          required: true,
          minLength: 8,
        })}
        <div className="grid grid-cols-2 gap-3">
          {field("country", "Country (2 letters)", "text", { maxLength: 2 })}
          {field("default_currency", "Currency", "text", { maxLength: 3 })}
        </div>
        {err && !err.details && (
          <p className="text-sm text-[#A4201A]">{err.message}</p>
        )}
        <button disabled={busy} className="btn-primary w-full">
          {busy ? "Creating…" : "Create account"}
        </button>
        <p className="text-center text-sm text-ink-muted">
          Have an account?{" "}
          <Link className="font-semibold text-sky-deep" to="/login">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
