import { useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import { request, session } from "../api.js";
import { CURRENCIES } from "../lib.js";
import FieldError from "./FieldError.jsx";
import { ErrorNote } from "./ui.jsx";

/**
 * Shown in the app when the signed-in account has no business profile yet
 * (for example an account made in Django admin). Every dashboard, invoice and
 * receipt endpoint needs one, so we create it here with POST /businesses/.
 */
export default function BusinessSetup() {
  const { user, reload } = useAuth();
  const [f, setF] = useState({
    name: "",
    email: user?.email || "",
    default_currency: "USD",
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const biz = await request("/businesses/", {
        method: "POST",
        body: {
          name: f.name.trim(),
          email: f.email.trim(),
          default_currency: f.default_currency,
        },
      });
      if (biz?.id) session.setBusiness(biz.id);
      await reload();
    } catch (e2) {
      setErr(e2);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5 pt-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[28px] font-extrabold tracking-tight">
          Set up your business
        </h1>
        <p className="text-[15px] text-ink-muted">
          Your account does not have a business profile yet. Add one to see your
          dashboard and start creating invoices and receipts.
        </p>
      </div>
      <form onSubmit={submit} className="panel flex flex-col gap-4">
        <label className="lbl">
          Business name
          <input
            className="in"
            type="text"
            required
            maxLength={150}
            autoFocus
            placeholder="Your business"
            value={f.name}
            onChange={set("name")}
          />
          <FieldError error={err} name="name" />
        </label>
        <label className="lbl">
          Business email
          <input
            className="in"
            type="email"
            placeholder="hello@yourbusiness.com"
            value={f.email}
            onChange={set("email")}
          />
          <FieldError error={err} name="email" />
        </label>
        <label className="lbl">
          Currency
          <select
            className="in"
            value={f.default_currency}
            onChange={set("default_currency")}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}, {c.name}
              </option>
            ))}
          </select>
          <FieldError error={err} name="default_currency" />
        </label>
        <ErrorNote error={err} />
        <button
          type="submit"
          className="btn btn-p btn-lg w-full"
          disabled={busy || !f.name.trim()}
        >
          {busy ? "Creating…" : "Create business profile"}
        </button>
      </form>
    </div>
  );
}
