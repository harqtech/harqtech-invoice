import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { request } from "../api.js";
import { money } from "../lib.js";
import FieldError from "../components/FieldError.jsx";
import {
  EmptyState,
  ErrorNote,
  Loading,
  Notice,
  PageHeader,
  Pager,
  StatusChip,
} from "../components/ui.jsx";
import {
  IconClose,
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
} from "../components/icons.jsx";

// Editable Customer fields from the OpenAPI schema, in form order.
const BLANK = {
  name: "",
  company: "",
  email: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "",
  tax_id: "",
  notes: "",
  is_archived: false,
};

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const yes = (v) => v === true || v === "true";

function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] || "") + (parts[1]?.[0] || "")).toUpperCase();
}

function fmtMoney(value, currency) {
  const n = Number(value);
  const v = Number.isFinite(n) ? n : 0;
  try {
    return money(v, currency || "USD");
  } catch {
    return `${currency || ""} ${v.toFixed(2)}`.trim();
  }
}

/** "2026-03-14T…" -> "Mar 2026" */
function sinceLabel(value) {
  const m = /^(\d{4})-(\d{2})/.exec(String(value || ""));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
}

function fmtDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "";
}

function addressOf(c) {
  const cityLine = [c.city, c.state, c.postal_code].filter(Boolean).join(", ");
  return [c.address_line1, c.address_line2, cityLine, c.country]
    .filter(Boolean)
    .join(", ");
}

/** The invoices endpoint is untyped in the schema: accept a list or a paginated object. */
function invoiceList(data) {
  if (Array.isArray(data)) return { items: data, count: data.length };
  const items = Array.isArray(data?.results)
    ? data.results
    : Array.isArray(data?.invoices)
      ? data.invoices
      : [];
  return { items, count: Number(data?.count) || items.length };
}

/** ApiError with the plan_limit / email_not_verified special cases. */
function ApiErrorNote({ error }) {
  if (!error) return null;
  if (error.code === "plan_limit") {
    return (
      <ErrorNote>
        {error.message || "Your plan does not include this."}{" "}
        <Link to="/pricing" className="font-semibold underline">
          See plans
        </Link>
      </ErrorNote>
    );
  }
  if (error.code === "email_not_verified") {
    return (
      <ErrorNote>
        Please verify your email address first. Check your inbox for the
        verification link.
      </ErrorNote>
    );
  }
  return <ErrorNote error={error} />;
}

function Avatar({ name, big }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sky-tint font-bold text-sky-deep ${
        big ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm"
      }`}
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Add / edit dialog                                                   */
/* ------------------------------------------------------------------ */

function CustomerDialog({ customer, onClose, onSaved }) {
  const editing = !!customer?.id;
  const [f, setF] = useState(() => {
    const init = { ...BLANK };
    if (customer)
      for (const k of Object.keys(BLANK))
        init[k] =
          k === "is_archived" ? yes(customer[k]) : (customer[k] ?? "");
    return init;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const boxRef = useRef(null);
  const firstRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    firstRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === "Tab" && boxRef.current) {
        // Keep keyboard focus inside the dialog.
        const els = boxRef.current.querySelectorAll(
          "input, select, textarea, button, a[href]",
        );
        const list = [...els].filter((el) => !el.disabled);
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, []);

  const set = (k) => (e) =>
    setF((p) => ({
      ...p,
      [k]:
        e.target.type === "checkbox"
          ? e.target.checked
          : k === "country"
            ? e.target.value.toUpperCase()
            : e.target.value,
    }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const body = { ...f, name: f.name.trim(), email: f.email.trim() };
    if (!editing) delete body.is_archived;
    try {
      const saved = await request(
        editing ? `/customers/${customer.id}/` : "/customers/",
        { method: editing ? "PATCH" : "POST", body },
      );
      onSaved(saved, editing);
    } catch (e2) {
      setErr(e2);
      setBusy(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div>
      <label className="lbl">
        {label}
        <input
          className="in"
          name={name}
          value={f[name]}
          onChange={set(name)}
          {...props}
        />
      </label>
      <FieldError error={err} name={name} />
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101828]/50 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-dialog-title"
        className="flex max-h-[92vh] w-full max-w-[640px] flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <h2
            id="customer-dialog-title"
            className="font-display text-xl font-extrabold tracking-tight"
          >
            {editing ? "Edit customer" : "Add customer"}
          </h2>
          <button
            type="button"
            className="btn h-10 w-10 px-0"
            aria-label="Close"
            onClick={onClose}
          >
            <IconClose size={18} />
          </button>
        </div>
        <form
          onSubmit={submit}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5">
            <ApiErrorNote error={err} />
            <div className="grid gap-4 sm:grid-cols-2">
              {field("name", "Name", {
                ref: firstRef,
                required: true,
                maxLength: 150,
                autoComplete: "off",
              })}
              {field("company", "Company", { maxLength: 150 })}
              {field("email", "Email", {
                type: "email",
                maxLength: 254,
                autoComplete: "off",
              })}
              {field("phone", "Phone", { type: "tel", maxLength: 30 })}
            </div>
            <span className="cap pt-2">Address</span>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {field("address_line1", "Address line 1", { maxLength: 255 })}
              </div>
              <div className="sm:col-span-2">
                {field("address_line2", "Address line 2", { maxLength: 255 })}
              </div>
              {field("city", "City", { maxLength: 100 })}
              {field("state", "State / region", { maxLength: 100 })}
              {field("postal_code", "Postal code", { maxLength: 20 })}
              {field("country", "Country code", {
                maxLength: 2,
                placeholder: "e.g. US",
                pattern: "[A-Z]{2}",
                autoComplete: "off",
              })}
            </div>
            <span className="cap pt-2">Other</span>
            {field("tax_id", "Tax ID", { maxLength: 60 })}
            <div>
              <label className="lbl">
                Notes
                <textarea
                  className="in"
                  rows={3}
                  name="notes"
                  value={f.notes}
                  onChange={set("notes")}
                />
              </label>
              <FieldError error={err} name="notes" />
            </div>
            {editing && (
              <div>
                <label className="flex items-center gap-3 text-sm font-semibold text-ink-mid">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-sky-deep"
                    checked={f.is_archived}
                    onChange={set("is_archived")}
                  />
                  Archived (hidden when picking a customer for a new invoice)
                </label>
                <FieldError error={err} name="is_archived" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2.5 border-t border-line px-6 py-4">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-p"
              disabled={busy || !f.name.trim()}
            >
              {busy ? "Saving…" : editing ? "Save changes" : "Add customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detail panel                                                        */
/* ------------------------------------------------------------------ */

const SHOW_INVOICES = 8;

function CustomerDetail({
  customer,
  currency,
  readOnly,
  onClose,
  onEdit,
  onDeleted,
}) {
  const id = customer.id;
  const [inv, setInv] = useState(null); // { id, data, error }
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [delErr, setDelErr] = useState(null);
  const headRef = useRef(null);

  useEffect(() => {
    let live = true;
    request(`/customers/${id}/invoices/`)
      .then((data) => live && setInv({ id, data, error: null }))
      .catch((error) => live && setInv({ id, data: null, error }));
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    const el = headRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [id]);

  const invLoading = inv?.id !== id;
  const { items, count } = invoiceList(inv?.data);
  const address = addressOf(customer);
  const since = sinceLabel(customer.created_at);
  const nInvoices = Number(customer.invoice_count);

  const remove = async () => {
    setDeleting(true);
    setDelErr(null);
    try {
      await request(`/customers/${id}/`, { method: "DELETE" });
      onDeleted(customer);
    } catch (e) {
      setDelErr(e);
      setDeleting(false);
    }
  };

  return (
    <aside
      className="panel flex min-w-0 flex-[1_1_300px] flex-col gap-[18px]"
      aria-label="Customer details"
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={customer.name} big />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2
            ref={headRef}
            tabIndex={-1}
            className="scroll-mt-24 break-words text-xl font-bold outline-none"
          >
            {customer.name}
          </h2>
          {customer.company && customer.company !== customer.name && (
            <span className="text-sm text-ink-mid">{customer.company}</span>
          )}
          {since && (
            <span className="text-[13px] text-ink-muted">
              Customer since {since}
            </span>
          )}
          {yes(customer.is_archived) && (
            <span className="chip chip-draft mt-1 self-start">Archived</span>
          )}
        </div>
        <button
          type="button"
          className="btn h-10 w-10 shrink-0 px-0"
          aria-label="Close customer details"
          onClick={onClose}
        >
          <IconClose size={18} />
        </button>
      </div>

      {(customer.email || customer.phone || address || customer.tax_id) && (
        <div className="flex flex-col gap-2.5 break-words text-sm text-ink-muted">
          {customer.email && (
            <a
              href={`mailto:${customer.email}`}
              className="hover:text-sky-deep hover:underline"
            >
              {customer.email}
            </a>
          )}
          {customer.phone && <span>{customer.phone}</span>}
          {address && <span>{address}</span>}
          {customer.tax_id && <span>Tax ID: {customer.tax_id}</span>}
        </div>
      )}

      {customer.notes && (
        <p className="whitespace-pre-line rounded-xl bg-app p-3.5 text-sm text-ink-mid">
          {customer.notes}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1 rounded-xl bg-app p-3.5">
          <span className="cap text-[11px]">Invoices</span>
          <span className="font-display text-2xl font-extrabold tracking-tight">
            {Number.isFinite(nInvoices) ? nInvoices : "—"}
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-1 rounded-xl bg-app p-3.5">
          <span className="cap text-[11px]">Outstanding</span>
          <span className="truncate font-display text-2xl font-extrabold tracking-tight">
            {fmtMoney(customer.outstanding, currency)}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className="cap">Latest invoices</span>
        {invLoading ? (
          <Loading label="Loading invoices…" />
        ) : inv.error ? (
          <ApiErrorNote error={inv.error} />
        ) : items.length === 0 ? (
          <p className="py-2.5 text-sm text-ink-muted">
            No invoices for this customer yet.
          </p>
        ) : (
          <ul className="flex flex-col">
            {items.slice(0, SHOW_INVOICES).map((i, n, arr) => (
              <li
                key={i.id || i.number || n}
                className={n < arr.length - 1 ? "border-b border-[#EEF0F4]" : ""}
              >
                <Link
                  to={`/app/invoices/${i.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg py-2.5 text-sm hover:bg-app"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold">
                      {i.number || "Draft invoice"}
                    </span>
                    {(i.issue_date || i.total != null) && (
                      <span className="text-xs text-ink-muted">
                        {[
                          fmtDate(i.issue_date),
                          i.total != null
                            ? fmtMoney(i.total, i.currency || currency)
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                  </span>
                  <StatusChip status={i.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!invLoading && count > SHOW_INVOICES && (
          <p className="pt-1 text-xs text-ink-muted">
            Showing the latest {SHOW_INVOICES} of {count}.
          </p>
        )}
      </div>

      {!readOnly && (
        <Link
          to={`/app/invoices/new?customer=${encodeURIComponent(id)}`}
          className="btn btn-p w-full"
        >
          <IconPlus size={18} />
          Create invoice for this customer
        </Link>
      )}

      {!readOnly &&
        (confirm ? (
          <div
            className="flex flex-col gap-3 rounded-xl border border-[#F5C2C0] bg-[#FDE6E6]/50 p-4"
            role="group"
            aria-label="Confirm delete"
          >
            <p className="text-sm text-ink">
              Delete <strong>{customer.name}</strong>? This cannot be undone.
              Their existing invoices keep the details they were sent with.
            </p>
            <ApiErrorNote error={delErr} />
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                className="btn btn-danger"
                onClick={remove}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setConfirm(false);
                  setDelErr(null);
                }}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className="btn flex-1"
              onClick={() => onEdit(customer)}
            >
              <IconEdit size={18} />
              Edit
            </button>
            <button
              type="button"
              className="btn btn-danger flex-1"
              onClick={() => setConfirm(true)}
            >
              <IconTrash size={18} />
              Delete
            </button>
          </div>
        ))}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const ROW =
  "grid grid-cols-[minmax(0,1.3fr)_minmax(0,1.4fr)_140px_90px_130px_90px] items-center gap-3";

export default function Customers() {
  const { business } = useAuth();
  const currency = business?.default_currency || "USD";
  const readOnly = yes(business?.is_read_only);

  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState(null); // { key, data, error }
  const [selected, setSelected] = useState(null);
  const [dialog, setDialog] = useState(null); // null | {} (new) | customer
  const [notice, setNotice] = useState("");

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const key = `${term}|${page}|${reload}`;
  useEffect(() => {
    let live = true;
    request("/customers/", { query: { q: term, page } })
      .then((data) => live && setResult({ key, data, error: null }))
      .catch((error) => {
        if (!live) return;
        // The page vanished (e.g. its last row was deleted): step back one.
        if (error?.status === 404 && page > 1) setPage((p) => Math.max(1, p - 1));
        else setResult({ key, data: null, error });
      });
    return () => {
      live = false;
    };
  }, [key, term, page]);

  const loading = result?.key !== key;
  const data = result?.data;
  const error = result?.error;
  const rows = Array.isArray(data?.results) ? data.results : [];
  const planLimited = error?.code === "plan_limit";

  const closeDialog = () => setDialog(null);
  const onSaved = (saved, editing) => {
    setDialog(null);
    setNotice(editing ? "Customer updated." : "Customer added.");
    if (saved?.id) setSelected(saved);
    setReload((n) => n + 1);
  };
  const onDeleted = (c) => {
    setSelected(null);
    setNotice(`${c.name || "Customer"} was deleted.`);
    if (rows.length === 1 && page > 1) setPage((p) => p - 1);
    else setReload((n) => n + 1);
  };
  const openDialog = (c) => {
    setNotice("");
    setDialog(c);
  };

  // Success notices fade out after a few seconds.
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  // Keep the selected customer in sync with fresh list data when it is on this page.
  const current =
    (selected && rows.find((c) => c.id === selected.id)) || selected;

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Everyone you bill, with their contact details and invoices."
      >
        {!planLimited && !readOnly && (
          <button
            type="button"
            className="btn btn-p"
            onClick={() => openDialog({})}
          >
            <IconPlus size={18} />
            Add customer
          </button>
        )}
      </PageHeader>

      <Notice>{notice}</Notice>

      {planLimited ? (
        <section className="panel flex flex-col items-start gap-3">
          <h2 className="font-display text-xl font-extrabold tracking-tight">
            Save customers with a paid plan
          </h2>
          <p className="max-w-xl text-[15px] text-ink-muted">
            {error.message ||
              "Your current plan does not include a customer list."}{" "}
            Upgrade to keep your customers' details and fill them into new
            invoices in one click.
          </p>
          <Link to="/pricing" className="btn btn-p">
            See plans
          </Link>
        </section>
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <section className="panel flex min-w-0 flex-[2_1_640px] flex-col gap-3 max-md:!border-0 max-md:!bg-transparent max-md:!p-0 max-md:!shadow-none">
            <div className="relative w-full md:max-w-[360px]">
              <IconSearch
                size={18}
                className="pointer-events-none absolute left-3 top-[15px] text-[#667085]"
              />
              <input
                className="in pl-[38px]"
                type="search"
                aria-label="Search customers"
                placeholder="Search customers"
                value={q}
                onChange={(e) => {
                  setNotice("");
                  setQ(e.target.value);
                }}
              />
            </div>

            {loading && !data ? (
              <Loading label="Loading customers…" />
            ) : error ? (
              <ApiErrorNote error={error} />
            ) : rows.length === 0 ? (
              term ? (
                <EmptyState title="No customers found">
                  Nothing matches “{term}”. Try a different name or email.
                </EmptyState>
              ) : (
                <EmptyState
                  title="No customers yet"
                  action={
                    !readOnly && (
                      <button
                        type="button"
                        className="btn btn-p"
                        onClick={() => openDialog({})}
                      >
                        <IconPlus size={18} />
                        Add customer
                      </button>
                    )
                  }
                >
                  Add the people and companies you bill to reuse their details
                  on every invoice.
                </EmptyState>
              )
            ) : (
              <>
              {/* Phones: one card per customer, as in the mobile design. */}
              <ul
                className={`flex flex-col gap-3 md:hidden ${loading ? "opacity-60" : ""}`}
                aria-busy={loading}
              >
                {rows.map((c) => {
                  const on = current?.id === c.id;
                  const count = Number(c.invoice_count);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-pressed={on}
                        className={`flex w-full items-center gap-3.5 rounded-2xl bg-white px-4 py-3.5 text-left ${
                          on
                            ? "border-2 border-sky-brand"
                            : "border border-line"
                        }`}
                        onClick={() => {
                          setNotice("");
                          setSelected(c);
                        }}
                      >
                        <Avatar name={c.name} />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="truncate text-base font-semibold">
                            {c.name}
                          </span>
                          {c.email && (
                            <span className="truncate text-[13px] text-ink-muted">
                              {c.email}
                            </span>
                          )}
                          {c.phone && (
                            <span className="truncate text-[13px] text-ink-muted">
                              {c.phone}
                            </span>
                          )}
                          {yes(c.is_archived) && (
                            <span className="text-xs text-ink-muted">
                              Archived
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-0.5">
                          <span className="text-[15px] font-bold">
                            {fmtMoney(c.outstanding, currency)}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {Number.isFinite(count)
                              ? `${count} ${count === 1 ? "invoice" : "invoices"}`
                              : "Outstanding"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div
                className={`hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`}
                aria-busy={loading}
              >
                <div className="min-w-[760px]" role="table" aria-label="Customers">
                  <div
                    role="row"
                    className={`${ROW} cap border-b border-[#EEF0F4] py-2.5`}
                  >
                    <span role="columnheader">Customer</span>
                    <span role="columnheader">Email</span>
                    <span role="columnheader">Phone</span>
                    <span role="columnheader" className="text-right">
                      Invoices
                    </span>
                    <span role="columnheader" className="text-right">
                      Outstanding
                    </span>
                    <span role="columnheader">
                      <span className="sr-only">Actions</span>
                    </span>
                  </div>
                  {rows.map((c, n) => {
                    const on = current?.id === c.id;
                    const count = Number(c.invoice_count);
                    return (
                      <div
                        key={c.id}
                        role="row"
                        className={`${ROW} py-3 text-sm ${
                          on ? "rounded-[10px] bg-[#F0F9FF] px-2" : ""
                        } ${
                          n < rows.length - 1 && !on
                            ? "border-b border-[#EEF0F4]"
                            : ""
                        }`}
                      >
                        <span
                          role="cell"
                          className="flex min-w-0 items-center gap-3 font-semibold"
                        >
                          <Avatar name={c.name} />
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate">{c.name}</span>
                            {yes(c.is_archived) && (
                              <span className="text-xs font-normal text-ink-muted">
                                Archived
                              </span>
                            )}
                          </span>
                        </span>
                        <span role="cell" className="truncate text-ink-muted">
                          {c.email || "—"}
                        </span>
                        <span role="cell" className="truncate text-ink-muted">
                          {c.phone || "—"}
                        </span>
                        <span role="cell" className="text-right">
                          {Number.isFinite(count) ? count : "—"}
                        </span>
                        <span role="cell" className="text-right font-semibold">
                          {fmtMoney(c.outstanding, currency)}
                        </span>
                        <span role="cell" className="text-right">
                          <button
                            type="button"
                            className="btn h-10 px-3.5 text-sm"
                            aria-label={`View ${c.name}`}
                            aria-pressed={on}
                            onClick={() => {
                              setNotice("");
                              setSelected(c);
                            }}
                          >
                            View
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              </>
            )}
            <Pager page={page} data={data} onPage={setPage} />
          </section>

          {current ? (
            <CustomerDetail
              key={current.id}
              customer={current}
              currency={currency}
              readOnly={readOnly}
              onClose={() => setSelected(null)}
              onEdit={openDialog}
              onDeleted={onDeleted}
            />
          ) : (
            rows.length > 0 && (
              <aside
                className="panel flex min-w-0 flex-[1_1_300px] flex-col items-center gap-2 py-10 text-center max-md:hidden"
                aria-label="Customer details"
              >
                <p className="font-semibold">No customer selected</p>
                <p className="text-sm text-ink-muted">
                  Choose View on a customer to see their details and invoices.
                </p>
              </aside>
            )
          )}
        </div>
      )}

      {dialog && (
        <CustomerDialog
          customer={dialog.id ? dialog : null}
          onClose={closeDialog}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
