import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../AuthContext.jsx";
import { downloadBlob, request } from "../api.js";
import FieldError from "../components/FieldError.jsx";

const emptyItem = () => ({
  description: "",
  quantity: "1",
  unit_price: "0.00",
});

export default function InvoiceNew() {
  const { business, user, logout } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [f, setF] = useState({
    customer: "",
    number: "",
    currency: business?.default_currency || "NGN",
    tax_label: business?.default_tax_label || "VAT",
    tax_rate: business?.default_tax_rate || "0",
    discount_type: "percent",
    discount_value: "0",
    notes: "",
    terms: "",
    template: "",
    items: [emptyItem()],
  });
  const [saved, setSaved] = useState(null);
  const [html, setHtml] = useState("");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    request("/customers/")
      .then((r) => setCustomers(r.results))
      .catch(() => {});
    request("/templates/", { query: { type: "invoice" } })
      .then(setTemplates)
      .catch(() => {});
    request("/invoices/next-number/")
      .then((r) => setF((p) => ({ ...p, number: r.number })))
      .catch(() => {});
  }, []);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setItem = (i, k, v) =>
    setF({
      ...f,
      items: f.items.map((it, n) => (n === i ? { ...it, [k]: v } : it)),
    });

  const body = useMemo(() => {
    const b = { ...f, items: f.items.filter((i) => i.description.trim()) };
    if (!b.customer) delete b.customer;
    if (!b.template) delete b.template;
    if (!b.number) delete b.number;
    return b;
  }, [f]);

  // live preview, debounced 400ms: the server returns the exact HTML the PDF uses
  const timer = useRef();
  useEffect(() => {
    clearTimeout(timer.current);
    if (!body.items.length) {
      setHtml("");
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const { number, ...rest } = body;
        setHtml(
          await request("/documents/preview/", {
            method: "POST",
            body: rest,
            as: "text",
          }),
        );
      } catch (e) {
        if (e.code === "plan_limit")
          setNotice("This template needs a higher plan.");
      }
    }, 400);
    return () => clearTimeout(timer.current);
  }, [body]);

  const save = async (status) => {
    setBusy(true);
    setErr(null);
    setNotice("");
    try {
      const payload = { ...body, status };
      const inv = saved
        ? await request(`/invoices/${saved.id}/`, {
            method: "PATCH",
            body: payload,
          })
        : await request("/invoices/", { method: "POST", body: payload });
      setSaved(inv);
      setNotice(status === "draft" ? "Draft saved." : "Invoice finalized.");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  };

  const pdf = async () => {
    if (!saved) return setNotice("Save the invoice first.");
    try {
      downloadBlob(
        await request(`/invoices/${saved.id}/pdf/`, { as: "blob" }),
        `${saved.number}.pdf`,
      );
    } catch (e) {
      setErr(e);
    }
  };

  const upgrade = err?.code === "plan_limit";

  return (
    <div className="min-h-screen">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <span className="rounded-[10px] bg-white px-3 py-2 font-display text-lg font-extrabold text-navy">
            Harqtech Invoice
          </span>
          <div className="flex items-center gap-3 text-sm text-white">
            <span className="hidden sm:inline">{user?.email}</span>
            <button className="font-semibold underline" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      {business?.is_read_only && (
        <p className="bg-[#FFF1CC] px-5 py-2 text-center text-sm text-[#7A4B00]">
          This business is read-only on your current plan. Upgrade to edit.
        </p>
      )}

      <main className="mx-auto grid max-w-7xl gap-6 px-5 py-6 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="card grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Customer</label>
              <select
                className="field"
                value={f.customer}
                onChange={set("customer")}
              >
                <option value="">Choose a customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <FieldError error={err} name="customer" />
            </div>
            <div>
              <label className="label">Number</label>
              <input
                className="field"
                value={f.number}
                onChange={set("number")}
              />
              <FieldError error={err} name="number" />
            </div>
            <div>
              <label className="label">Currency</label>
              <input
                className="field"
                maxLength={3}
                value={f.currency}
                onChange={set("currency")}
              />
            </div>
            <div>
              <label className="label">Template</label>
              <select
                className="field"
                value={f.template}
                onChange={set("template")}
              >
                <option value="">Business default</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.is_locked}>
                    {t.name}
                    {t.is_locked ? " (upgrade)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-3 font-bold">Items</h2>
            <FieldError error={err} name="items" />
            <div className="space-y-3">
              {f.items.map((it, i) => (
                <div key={i} className="rounded-xl border border-line p-3">
                  <input
                    className="field"
                    placeholder="Description"
                    value={it.description}
                    onChange={(e) => setItem(i, "description", e.target.value)}
                  />
                  <div className="mt-2 grid grid-cols-[80px_1fr_auto] gap-2">
                    <input
                      className="field"
                      inputMode="decimal"
                      value={it.quantity}
                      onChange={(e) => setItem(i, "quantity", e.target.value)}
                    />
                    <input
                      className="field"
                      inputMode="decimal"
                      value={it.unit_price}
                      onChange={(e) => setItem(i, "unit_price", e.target.value)}
                    />
                    <button
                      type="button"
                      className="px-2 text-sm font-semibold text-[#A4201A]"
                      onClick={() =>
                        setF({ ...f, items: f.items.filter((_, n) => n !== i) })
                      }
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="mt-3 w-full rounded-[10px] border border-sky-deep bg-sky-soft py-3 font-semibold text-sky-deep"
              onClick={() => setF({ ...f, items: [...f.items, emptyItem()] })}
            >
              + Add item
            </button>
          </section>

          <section className="card grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Discount (%)</label>
              <input
                className="field"
                inputMode="decimal"
                value={f.discount_value}
                onChange={set("discount_value")}
              />
            </div>
            <div>
              <label className="label">{f.tax_label} (%)</label>
              <input
                className="field"
                inputMode="decimal"
                value={f.tax_rate}
                onChange={set("tax_rate")}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Notes</label>
              <textarea
                rows="2"
                className="field"
                value={f.notes}
                onChange={set("notes")}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Terms</label>
              <textarea
                rows="2"
                className="field"
                value={f.terms}
                onChange={set("terms")}
              />
            </div>
          </section>

          {err && !err.details && (
            <p className="rounded-xl bg-[#FDE6E6] p-3 text-sm text-[#A4201A]">
              {upgrade
                ? "You have reached your plan limit. Upgrade to continue."
                : err.code === "email_not_verified"
                  ? "Please verify your email first."
                  : err.message}
            </p>
          )}
          {notice && (
            <p className="rounded-xl bg-[#E3F5EA] p-3 text-sm text-[#0B6B33]">
              {notice}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              className="btn-outline"
              onClick={() => save("draft")}
            >
              Save draft
            </button>
            <button
              disabled={busy}
              className="btn-primary"
              onClick={() => save("pending")}
            >
              Finalize
            </button>
            <button
              disabled={busy || !saved}
              className="btn-outline"
              onClick={pdf}
            >
              Download PDF
            </button>
          </div>
          {saved && (
            <p className="text-sm text-ink-muted">
              Server total:{" "}
              <b>
                {saved.currency} {saved.total}
              </b>
            </p>
          )}
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          {html ? (
            <iframe
              title="Invoice preview"
              srcDoc={html}
              className="h-[80vh] w-full rounded-xl border border-line bg-white shadow-lg"
            />
          ) : (
            <div className="grid h-[40vh] place-items-center rounded-xl border border-dashed border-line text-sm text-ink-muted">
              Add an item to see the live preview.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
