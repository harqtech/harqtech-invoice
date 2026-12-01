import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import FieldError from "../components/FieldError.jsx";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: "", password: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(f.email, f.password);
      nav("/app/invoices/new");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };
  const msg =
    err &&
    (err.code === "no_active_account"
      ? "Wrong email or password."
      : err.code === "throttled"
        ? "Too many attempts. Wait a minute."
        : err.message);

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <h1 className="font-display text-3xl font-extrabold">Welcome back</h1>
      <form onSubmit={submit} className="card mt-6 space-y-4">
        <div>
          <label className="label">Email</label>
          <input
            type="email"
            required
            className="field"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Password</label>
          <input
            type="password"
            required
            className="field"
            value={f.password}
            onChange={(e) => setF({ ...f, password: e.target.value })}
          />
          <FieldError error={err} name="password" />
        </div>
        {msg && <p className="text-sm text-[#A4201A]">{msg}</p>}
        <button disabled={busy} className="btn-primary w-full">
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-center text-sm text-ink-muted">
          New here?{" "}
          <Link className="font-semibold text-sky-deep" to="/register">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
