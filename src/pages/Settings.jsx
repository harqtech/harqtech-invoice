import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { CURRENCIES, planCodeOf } from "../lib.js";
import FieldError from "../components/FieldError.jsx";
import { IconUpload } from "../components/icons.jsx";
import { prepareLogo } from "../image.js";
import PasswordInput from "../components/PasswordInput.jsx";
import SignatureUpload from "../components/SignatureUpload.jsx";
import {
  EmptyState,
  ErrorNote,
  Notice,
  PageHeader,
} from "../components/ui.jsx";

// Business fields this page edits, with how to read them from the API object.
const TEXT_FIELDS = [
  "name",
  "email",
  "phone",
  "tax_id",
  "address_line1",
  "address_line2",
  "city",
  "state",
  "postal_code",
  "country",
  "default_currency",
  "invoice_prefix",
  "receipt_prefix",
  "default_tax_label",
  "default_notes",
  "default_terms",
];

const TERM_OPTIONS = [
  [0, "On receipt"],
  [7, "7 days"],
  [14, "14 days"],
  [30, "30 days"],
  [45, "45 days"],
  [60, "60 days"],
  [90, "90 days"],
];

const truthy = (v) => v === true || v === "true" || v === "True";
const falsy = (v) => v === false || v === "false" || v === "False";

// Signature settings, used only when the server sends them back (older
// servers do not have them, and the Signatures section stays hidden).
const has = (b, k) => !!b && typeof b === "object" && k in b;

function formFrom(b) {
  const f = {};
  for (const k of TEXT_FIELDS) f[k] = b?.[k] ?? "";
  f.default_currency = f.default_currency || "USD";
  f.default_tax_rate =
    b?.default_tax_rate != null && b.default_tax_rate !== ""
      ? String(Number(b.default_tax_rate))
      : "";
  f.default_payment_terms_days = String(b?.default_payment_terms_days ?? 14);
  f.number_padding = String(b?.number_padding ?? 4);
  f.default_template = b?.default_template ?? "";
  if (has(b, "show_signature")) f.show_signature = !falsy(b.show_signature);
  if (has(b, "show_customer_signature")) f.show_customer_signature = truthy(b.show_customer_signature);
  if (has(b, "signature_name")) f.signature_name = b.signature_name ?? "";
  return f;
}

function payloadFrom(f) {
  const body = {};
  for (const k of TEXT_FIELDS) body[k] = String(f[k] ?? "").trim();
  body.country = body.country.toUpperCase();
  body.default_tax_rate = f.default_tax_rate === "" ? "0" : String(f.default_tax_rate);
  body.default_payment_terms_days = Number(f.default_payment_terms_days) || 0;
  body.number_padding = Number(f.number_padding) || 1;
  body.default_template = f.default_template || null;
  if ("show_signature" in f) body.show_signature = !!f.show_signature;
  if ("show_customer_signature" in f) body.show_customer_signature = !!f.show_customer_signature;
  if ("signature_name" in f) body.signature_name = String(f.signature_name ?? "").trim();
  return body;
}

const preview = (prefix, next, padding) =>
  next == null
    ? ""
    : `${prefix || ""}${String(next).padStart(Number(padding) || 1, "0")}`;

const initials = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

const planLabel = (code) =>
  code ? `${String(code)[0].toUpperCase()}${String(code).slice(1)}` : "Free";

/** ErrorNote with the plan_limit / email_not_verified special cases. */
function ApiErrorNote({ error }) {
  if (!error) return null;
  if (error.code === "plan_limit")
    return (
      <ErrorNote>
        {error.message || "Your plan does not include this."}{" "}
        <Link to="/pricing" className="font-semibold underline">
          See plans
        </Link>
      </ErrorNote>
    );
  if (error.code === "email_not_verified")
    return (
      <ErrorNote>
        Please verify your email address first. Check your inbox for the
        verification link.
      </ErrorNote>
    );
  return <ErrorNote error={error} />;
}

function Section({ title, subtitle, children }) {
  return (
    <section className="panel flex flex-col gap-[18px]">
      <div>
        <h2 className="mb-1 text-lg font-bold">{title}</h2>
        <p className="text-sm text-ink-mid">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

export default function Settings() {
  const { business } = useAuth();
  if (!business)
    return (
      <>
        <PageHeader title="Settings" />
        <EmptyState title="No business found">
          Your account has no business profile yet. Try signing out and in
          again.
        </EmptyState>
      </>
    );
  return <SettingsBody key={business.id} business={business} />;
}

function SettingsBody({ business }) {
  const { user, reload } = useAuth();
  const [saved, setSaved] = useState(() => formFrom(business));
  const [form, setForm] = useState(saved);
  const [biz, setBiz] = useState(business);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const [ok, setOk] = useState("");

  const [templates, setTemplates] = useState(null);
  const [tplErr, setTplErr] = useState(null);

  const [logoBusy, setLogoBusy] = useState(false);
  const [logoErr, setLogoErr] = useState(null);
  const [logoOk, setLogoOk] = useState("");
  // The picture just chosen, shown at once while it uploads.
  const [logoLocal, setLogoLocal] = useState("");
  // The server's logo link did not open (saved, but the server cannot show it).
  const [logoBroken, setLogoBroken] = useState("");
  // A picture is being dragged over the logo box (computers).
  const [logoDrag, setLogoDrag] = useState(false);

  useEffect(() => {
    let live = true;
    request("/templates/")
      .then((d) => {
        if (!live) return;
        const list = Array.isArray(d) ? d : d?.results || [];
        setTemplates(
          list.filter((t) => !t.doc_type || t.doc_type !== "receipt"),
        );
      })
      .catch((e) => live && setTplErr(e));
    return () => {
      live = false;
    };
  }, []);

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(saved),
    [form, saved],
  );
  const readOnly = truthy(biz?.is_read_only);
  const logoOff = logoBusy || readOnly;

  const set = (k) => (e) => {
    const v = e.target.value;
    setOk("");
    setForm((f) => ({ ...f, [k]: v }));
  };
  const setCheck = (k) => (e) => {
    const v = e.target.checked;
    setOk("");
    setForm((f) => ({ ...f, [k]: v }));
  };
  // The server can store a signature (it sends signature_url, even if empty).
  const sigSupported = has(biz, "signature_url");

  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setErr(null);
    setOk("");
    try {
      const res = await request(`/businesses/${business.id}/`, {
        method: "PATCH",
        body: payloadFrom(form),
      });
      const next = formFrom(res);
      setBiz(res);
      setSaved(next);
      setForm(next);
      setOk("Your settings have been saved.");
      reload().catch(() => {});
    } catch (e2) {
      setErr(e2);
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file) => {
    if (!file) return;
    setLogoErr(null);
    setLogoOk("");
    setLogoBroken("");
    let upload;
    try {
      // Shrink and convert in the browser: big photos and odd formats upload fine.
      upload = await prepareLogo(file);
    } catch (e2) {
      setLogoErr(e2);
      return;
    }
    const local = URL.createObjectURL(upload);
    setLogoLocal((old) => {
      if (old) URL.revokeObjectURL(old);
      return local;
    });
    setLogoBusy(true);
    try {
      const fd = new FormData();
      fd.append("logo", upload, upload.name);
      const res = await request(`/businesses/${business.id}/logo/`, {
        method: "POST",
        form: fd,
        timeout: 60000,
      });
      if (res) setBiz((b) => ({ ...b, logo_url: res.logo_url ?? b.logo_url }));
      setLogoOk(
        res?.logo_url
          ? "Logo updated. It will show on your invoices and receipts."
          : "Logo sent, but the server did not send back a link to it. Reload the page to check it was saved.",
      );
      reload().catch(() => {});
    } catch (e2) {
      setLogoErr(e2);
      setLogoLocal((old) => {
        if (old) URL.revokeObjectURL(old);
        return "";
      });
    } finally {
      setLogoBusy(false);
    }
  };
  // While uploading, the chosen picture; after, the server's copy.
  const logoSrc = logoBusy && logoLocal ? logoLocal : logoBroken ? logoLocal : biz?.logo_url || logoLocal;

  const currencies = CURRENCIES.some((c) => c.code === form.default_currency)
    ? CURRENCIES
    : [
        { code: form.default_currency, name: form.default_currency },
        ...CURRENCIES,
      ];
  const terms = TERM_OPTIONS.some(
    ([d]) => String(d) === form.default_payment_terms_days,
  )
    ? TERM_OPTIONS
    : [
        ...TERM_OPTIONS,
        [
          Number(form.default_payment_terms_days),
          `${form.default_payment_terms_days} days`,
        ],
      ].sort((a, b) => a[0] - b[0]);

  const otherErrors =
    err?.details &&
    Object.keys(err.details).filter(
      (k) => !TEXT_FIELDS.includes(k) && !(k in form),
    );

  return (
    <>
      <PageHeader title="Settings" actionsClassName="max-lg:hidden">
        {dirty && (
          <span
            className="self-center text-sm text-ink-muted"
            role="status"
          >
            Unsaved changes
          </span>
        )}
        <button
          type="submit"
          form="settings-form"
          className="btn btn-p"
          disabled={saving || !dirty || readOnly}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </PageHeader>

      {/* Phones and tablets: Save sits just above the tab bar while there are changes. */}
      {dirty && !readOnly && (
        <>
          <div className="fixed inset-x-0 bottom-[calc(61px_+_max(6px,env(safe-area-inset-bottom)))] z-10 flex items-center gap-3 border-t border-line bg-surface px-4 py-3 lg:hidden">
            <span className="flex-1 text-sm text-ink-muted">Unsaved changes</span>
            <button
              type="submit"
              form="settings-form"
              className="btn btn-p h-12 flex-1"
              disabled={saving}
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </>
      )}

      <div className="flex max-w-[860px] flex-col gap-5">
        {readOnly && (
          <ErrorNote>
            This business is read-only on your current plan.{" "}
            <Link to="/pricing" className="font-semibold underline">
              See plans
            </Link>{" "}
            to make changes again.
          </ErrorNote>
        )}
        <ApiErrorNote error={err} />
        {otherErrors?.length > 0 && (
          <ErrorNote>
            {otherErrors
              .map((k) => {
                const m = err.details[k];
                return Array.isArray(m) ? m.join(" ") : String(m);
              })
              .join(" ")}
          </ErrorNote>
        )}
        <Notice>{ok}</Notice>

        <form
          id="settings-form"
          onSubmit={save}
          noValidate
          className="flex flex-col gap-5"
        >
          <Section
            title="Business profile"
            subtitle="Shown at the top of every invoice and receipt."
          >
            <div className="flex flex-wrap items-start gap-5">
              {/* Phones: logo beside the button and its messages. Wider: a column.
                  The button and the logo box are labels for the file input, so
                  the browser itself opens the file picker (a script-triggered
                  click can be blocked). On computers a picture can also be
                  dropped on the box. */}
              <div className="flex w-full items-center gap-4 sm:w-[180px] sm:flex-col sm:items-start sm:gap-2.5">
                <label
                  htmlFor={logoOff ? undefined : "logo-file"}
                  title={logoOff ? undefined : "Choose a logo, or drop a picture here"}
                  className={`shrink-0 rounded-2xl ${logoOff ? "" : "cursor-pointer"} ${logoDrag ? "ring-4 ring-sky-brand/60" : ""}`}
                  onDragOver={(e) => {
                    if (logoOff) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "copy";
                    setLogoDrag(true);
                  }}
                  onDragLeave={() => setLogoDrag(false)}
                  onDrop={(e) => {
                    setLogoDrag(false);
                    if (logoOff) return;
                    e.preventDefault();
                    uploadLogo(e.dataTransfer.files?.[0]);
                  }}
                >
                  {logoSrc ? (
                    <img
                      key={logoSrc}
                      src={logoSrc}
                      alt={`${form.name || "Business"} logo`}
                      className={`h-20 w-20 rounded-2xl border border-line bg-white object-contain sm:h-[120px] sm:w-[120px] ${logoBusy ? "opacity-60" : ""}`}
                      onError={() => {
                        // The server's link to the logo does not open.
                        if (logoSrc === biz?.logo_url) setLogoBroken(biz.logo_url);
                      }}
                    />
                  ) : (
                    <span
                      className="flex h-20 w-20 items-center justify-center rounded-2xl bg-sky-tint font-display text-[28px] font-extrabold text-sky-deep sm:h-[120px] sm:w-[120px] sm:text-[40px]"
                      aria-hidden="true"
                    >
                      {initials(form.name)}
                    </span>
                  )}
                </label>
                <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                  <label
                    className={`btn h-10 text-sm focus-within:ring-2 focus-within:ring-sky-brand/40 ${logoOff ? "cursor-not-allowed opacity-60" : ""}`}
                    aria-disabled={logoOff || undefined}
                  >
                    <IconUpload width={16} height={16} />
                    {logoBusy ? "Uploading…" : biz?.logo_url ? "Change logo" : "Upload logo"}
                    <input
                      id="logo-file"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/*"
                      className="sr-only"
                      disabled={logoOff}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        uploadLogo(file);
                      }}
                    />
                  </label>
                  <span className="text-xs text-ink-muted">
                    PNG or JPG, square works best.
                    <span className="hidden sm:inline"> Or drop a picture on the box.</span>
                  </span>
                  {readOnly && (
                    <p className="rounded-xl bg-warn-bg px-3 py-2 text-xs text-warn">
                      Logo upload is off because this business is read-only on your current plan.{" "}
                      <Link to="/pricing" className="font-semibold underline">
                        See plans
                      </Link>
                    </p>
                  )}
                  <div className="flex w-full flex-col gap-2" aria-live="polite">
                    <ApiErrorNote error={logoErr} />
                    {logoBroken ? (
                      <p className="rounded-xl bg-warn-bg px-3 py-2 text-xs text-warn">
                        Your logo was uploaded, but the server&apos;s link to it does not
                        open, so it may not show on invoices. This needs fixing on the
                        server (file storage).
                      </p>
                    ) : (
                      <Notice>{logoOk}</Notice>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid min-w-0 flex-[1_1_360px] grid-cols-1 gap-3.5 sm:grid-cols-2">
                <label className="lbl sm:col-span-2">
                  Business name
                  <input
                    className="in"
                    type="text"
                    value={form.name}
                    onChange={set("name")}
                    maxLength={150}
                    required
                  />
                  <FieldError error={err} name="name" />
                </label>
                <label className="lbl">
                  Email
                  <input
                    className="in"
                    type="email"
                    value={form.email}
                    onChange={set("email")}
                    autoComplete="email"
                  />
                  <FieldError error={err} name="email" />
                </label>
                <label className="lbl">
                  Phone
                  <input
                    className="in"
                    type="tel"
                    value={form.phone}
                    onChange={set("phone")}
                    maxLength={30}
                    autoComplete="tel"
                  />
                  <FieldError error={err} name="phone" />
                </label>
                <label className="lbl sm:col-span-2">
                  Tax or registration number
                  <input
                    className="in"
                    type="text"
                    value={form.tax_id}
                    onChange={set("tax_id")}
                    placeholder="Optional"
                    maxLength={60}
                  />
                  <FieldError error={err} name="tax_id" />
                </label>
                <label className="lbl sm:col-span-2">
                  Address line 1
                  <input
                    className="in"
                    type="text"
                    value={form.address_line1}
                    onChange={set("address_line1")}
                    placeholder="Street address"
                    autoComplete="address-line1"
                  />
                  <FieldError error={err} name="address_line1" />
                </label>
                <label className="lbl sm:col-span-2">
                  Address line 2
                  <input
                    className="in"
                    type="text"
                    value={form.address_line2}
                    onChange={set("address_line2")}
                    placeholder="Optional"
                    autoComplete="address-line2"
                  />
                  <FieldError error={err} name="address_line2" />
                </label>
                <label className="lbl">
                  City
                  <input
                    className="in"
                    type="text"
                    value={form.city}
                    onChange={set("city")}
                    maxLength={100}
                    autoComplete="address-level2"
                  />
                  <FieldError error={err} name="city" />
                </label>
                <label className="lbl">
                  State or region
                  <input
                    className="in"
                    type="text"
                    value={form.state}
                    onChange={set("state")}
                    maxLength={100}
                    autoComplete="address-level1"
                  />
                  <FieldError error={err} name="state" />
                </label>
                <label className="lbl">
                  Postal code
                  <input
                    className="in"
                    type="text"
                    value={form.postal_code}
                    onChange={set("postal_code")}
                    maxLength={20}
                    autoComplete="postal-code"
                  />
                  <FieldError error={err} name="postal_code" />
                </label>
                <label className="lbl">
                  Country code
                  <input
                    className="in uppercase"
                    type="text"
                    value={form.country}
                    onChange={(e) =>
                      set("country")({
                        target: {
                          value: e.target.value
                            .replace(/[^a-z]/gi, "")
                            .toUpperCase(),
                        },
                      })
                    }
                    maxLength={2}
                    placeholder="e.g. NG"
                    autoComplete="country"
                    aria-describedby="country-hint"
                  />
                  <span
                    id="country-hint"
                    className="text-xs font-normal text-ink-muted"
                  >
                    Two letters, for example US, GB or NG.
                  </span>
                  <FieldError error={err} name="country" />
                </label>
              </div>
            </div>
          </Section>

          {sigSupported && (
            <Section
              title="Signatures"
              subtitle="Sign your invoices and receipts, and leave a space for your customer to sign."
            >
              <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
                <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
                  <h3 className="text-sm font-semibold text-ink-mid">Your signature</h3>
                  <SignatureUpload
                    businessId={business.id}
                    signatureUrl={biz?.signature_url || ""}
                    readOnly={readOnly}
                    onChange={(url) => {
                      setBiz((b) => ({ ...b, signature_url: url || null }));
                      reload().catch(() => {});
                    }}
                  />
                </div>

                <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
                  {"signature_name" in form && (
                    <label className="lbl">
                      Name under your signature
                      <input
                        className="in"
                        type="text"
                        value={form.signature_name}
                        onChange={set("signature_name")}
                        maxLength={100}
                        placeholder="e.g. Ada Okafor, Director"
                      />
                      <span className="text-xs font-normal text-ink-muted">
                        Optional. Printed under your signature.
                      </span>
                      <FieldError error={err} name="signature_name" />
                    </label>
                  )}
                  {"show_signature" in form && (
                    <div>
                      <label className="flex items-start gap-3 text-sm font-semibold text-ink-mid">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-deep"
                          checked={form.show_signature}
                          onChange={setCheck("show_signature")}
                        />
                        <span>
                          Show my signature on invoices and receipts
                          {!biz?.signature_url && (
                            <span className="block text-xs font-normal text-ink-muted">
                              Add your signature first.
                            </span>
                          )}
                        </span>
                      </label>
                      <FieldError error={err} name="show_signature" />
                    </div>
                  )}
                  {"show_customer_signature" in form && (
                    <div>
                      <label className="flex items-start gap-3 text-sm font-semibold text-ink-mid">
                        <input
                          type="checkbox"
                          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-deep"
                          checked={form.show_customer_signature}
                          onChange={setCheck("show_customer_signature")}
                        />
                        <span>
                          Add a space for the customer to sign
                          <span className="block text-xs font-normal text-ink-muted">
                            Prints a &ldquo;Customer signature&rdquo; line and a date line at the
                            bottom, for your customer to sign the printed copy.
                          </span>
                        </span>
                      </label>
                      <FieldError error={err} name="show_customer_signature" />
                    </div>
                  )}
                  {("show_signature" in form || "show_customer_signature" in form || "signature_name" in form) && (
                    <p className="text-xs text-ink-muted">
                      Press <span className="font-semibold">Save changes</span> after changing these.
                    </p>
                  )}
                </div>
              </div>
            </Section>
          )}

          <Section
            title="Invoice preferences"
            subtitle="Defaults applied to every new invoice."
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="lbl">
                Currency
                <select
                  className="in"
                  value={form.default_currency}
                  onChange={set("default_currency")}
                >
                  {currencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}, {c.name}
                    </option>
                  ))}
                </select>
                <FieldError error={err} name="default_currency" />
              </label>
              <label className="lbl">
                Invoice number prefix
                <input
                  className="in"
                  type="text"
                  value={form.invoice_prefix}
                  onChange={set("invoice_prefix")}
                  maxLength={10}
                  placeholder="INV-"
                />
                <FieldError error={err} name="invoice_prefix" />
              </label>
              <label className="lbl">
                Next invoice number
                <input
                  className="in"
                  type="text"
                  readOnly
                  disabled
                  value={preview(
                    form.invoice_prefix,
                    biz?.next_invoice_number,
                    form.number_padding,
                  )}
                />
              </label>
              <label className="lbl">
                Receipt number prefix
                <input
                  className="in"
                  type="text"
                  value={form.receipt_prefix}
                  onChange={set("receipt_prefix")}
                  maxLength={10}
                  placeholder="RCT-"
                />
                <FieldError error={err} name="receipt_prefix" />
              </label>
              <label className="lbl">
                Number padding (digits)
                <input
                  className="in"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={8}
                  value={form.number_padding}
                  onChange={set("number_padding")}
                />
                <FieldError error={err} name="number_padding" />
              </label>
              <label className="lbl">
                Next receipt number
                <input
                  className="in"
                  type="text"
                  readOnly
                  disabled
                  value={preview(
                    form.receipt_prefix,
                    biz?.next_receipt_number,
                    form.number_padding,
                  )}
                />
              </label>
              <label className="lbl">
                Payment due after
                <select
                  className="in"
                  value={form.default_payment_terms_days}
                  onChange={set("default_payment_terms_days")}
                >
                  {terms.map(([d, label]) => (
                    <option key={d} value={String(d)}>
                      {label}
                    </option>
                  ))}
                </select>
                <FieldError error={err} name="default_payment_terms_days" />
              </label>
              <label className="lbl">
                Default tax name
                <input
                  className="in"
                  type="text"
                  value={form.default_tax_label}
                  onChange={set("default_tax_label")}
                  maxLength={30}
                  placeholder="e.g. VAT"
                />
                <FieldError error={err} name="default_tax_label" />
              </label>
              <label className="lbl">
                Default tax (%)
                <input
                  className="in"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.default_tax_rate}
                  onChange={set("default_tax_rate")}
                  placeholder="0"
                />
                <FieldError error={err} name="default_tax_rate" />
              </label>
              <label className="lbl sm:col-span-2 lg:col-span-3">
                Default template
                <select
                  className="in"
                  value={form.default_template}
                  onChange={set("default_template")}
                  disabled={!templates && !tplErr}
                >
                  <option value="">
                    {templates ? "No default" : tplErr ? "No default" : "Loading templates…"}
                  </option>
                  {templates?.map((t) => {
                    const locked = truthy(t.is_locked);
                    return (
                      <option
                        key={t.id}
                        value={t.id}
                        disabled={locked && t.id !== form.default_template}
                      >
                        {t.name}
                        {locked
                          ? ` (${planLabel(t.required_plan)} plan)`
                          : ""}
                      </option>
                    );
                  })}
                  {form.default_template &&
                    templates &&
                    !templates.some((t) => t.id === form.default_template) && (
                      <option value={form.default_template}>
                        Current template
                      </option>
                    )}
                </select>
                {tplErr && (
                  <span className="text-xs font-normal text-bad">
                    Could not load templates: {tplErr.message}
                  </span>
                )}
                {templates?.some((t) => truthy(t.is_locked)) && (
                  <span className="text-xs font-normal text-ink-muted">
                    Locked templates need a higher plan.{" "}
                    <Link to="/pricing" className="font-semibold text-sky-deep underline">
                      See plans
                    </Link>
                  </span>
                )}
                <FieldError error={err} name="default_template" />
              </label>
              <label className="lbl sm:col-span-2 lg:col-span-3">
                Default notes
                <textarea
                  className="in resize-y"
                  rows={2}
                  value={form.default_notes}
                  onChange={set("default_notes")}
                  placeholder="For example: add your bank or payment details here."
                />
                <FieldError error={err} name="default_notes" />
              </label>
              <label className="lbl sm:col-span-2 lg:col-span-3">
                Default terms
                <textarea
                  className="in resize-y"
                  rows={2}
                  value={form.default_terms}
                  onChange={set("default_terms")}
                  placeholder="Optional"
                />
                <FieldError error={err} name="default_terms" />
              </label>
            </div>
          </Section>
        </form>

        <AccountSection user={user} />
      </div>
      {dirty && !readOnly && <div className="h-16 lg:hidden" aria-hidden="true" />}
    </>
  );
}

function AccountSection({ user }) {
  const { logout } = useAuth();
  const nav = useNavigate();

  const [pw, setPw] = useState({ old_password: "", new_password: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwErr, setPwErr] = useState(null);
  const [pwOk, setPwOk] = useState("");

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [verifyErr, setVerifyErr] = useState(null);

  const [plans, setPlans] = useState(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState(null);

  useEffect(() => {
    let live = true;
    request("/plans/", { auth: false })
      .then((d) => live && setPlans(Array.isArray(d) ? d : d?.results || []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const planCode = planCodeOf(user);
  const plan = plans?.find((p) => String(p.code).toLowerCase() === planCode);
  const planName = plan?.name || planLabel(planCode);
  const isFree = planCode === "free";

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwBusy) return;
    setPwBusy(true);
    setPwErr(null);
    setPwOk("");
    try {
      await request("/auth/change-password/", { method: "POST", body: pw });
      setPw({ old_password: "", new_password: "" });
      setPwOk("Your password has been changed.");
    } catch (e2) {
      setPwErr(e2);
    } finally {
      setPwBusy(false);
    }
  };

  const resend = async () => {
    setVerifyBusy(true);
    setVerifyErr(null);
    setVerifyMsg("");
    try {
      await request("/auth/resend-verification/", { method: "POST", as: "text" });
      setVerifyMsg("Verification email sent. Check your inbox.");
    } catch (e2) {
      setVerifyErr(e2);
    } finally {
      setVerifyBusy(false);
    }
  };

  const signOut = async () => {
    await logout();
    nav("/login");
  };

  const deleteAccount = async () => {
    setDelBusy(true);
    setDelErr(null);
    try {
      await request("/auth/me/", { method: "DELETE" });
      await logout();
      nav("/", { replace: true });
    } catch (e2) {
      setDelErr(e2);
      setDelBusy(false);
    }
  };

  const pwField = (k) => (e) => {
    const v = e.target.value;
    setPwOk("");
    setPw((p) => ({ ...p, [k]: v }));
  };

  return (
    <Section title="Account" subtitle="Sign-in details and your plan.">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <label className="lbl">
          <span className="flex flex-wrap items-center gap-2">
            Account email
            {user?.is_email_verified === false && (
              <span className="chip chip-pend">Not verified</span>
            )}
            {user?.is_email_verified === true && (
              <span className="chip chip-paid">Verified</span>
            )}
          </span>
          <input
            className="in"
            type="email"
            value={user?.email || ""}
            readOnly
            disabled
          />
        </label>
        {user?.full_name ? (
          <label className="lbl">
            Full name
            <input
              className="in"
              type="text"
              value={user.full_name}
              readOnly
              disabled
            />
          </label>
        ) : null}
        {user?.phone ? (
          <label className="lbl">
            Phone
            <input
              className="in"
              type="tel"
              value={user.phone}
              readOnly
              disabled
            />
          </label>
        ) : null}
      </div>

      {user?.is_email_verified === false && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-ink-mid">
              Verify your email to send invoices and receipts.
            </p>
            <button
              type="button"
              className="btn h-10 text-sm"
              onClick={resend}
              disabled={verifyBusy}
            >
              {verifyBusy ? "Sending…" : "Resend verification email"}
            </button>
          </div>
          <ErrorNote error={verifyErr} />
          <Notice>{verifyMsg}</Notice>
        </div>
      )}

      <form
        onSubmit={changePassword}
        noValidate
        className="flex flex-col gap-3.5 border-t border-line-soft pt-[18px]"
        aria-labelledby="pw-heading"
      >
        <h3 id="pw-heading" className="text-[15px] font-semibold">
          Change password
        </h3>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label className="lbl">
            Current password
            <PasswordInput
              className="in"
              autoComplete="current-password"
              value={pw.old_password}
              onChange={pwField("old_password")}
              required
            />
            <FieldError error={pwErr} name="old_password" />
          </label>
          <label className="lbl">
            New password
            <PasswordInput
              className="in"
              autoComplete="new-password"
              value={pw.new_password}
              onChange={pwField("new_password")}
              required
            />
            <FieldError error={pwErr} name="new_password" />
          </label>
        </div>
        {pwErr && !pwErr.details?.old_password && !pwErr.details?.new_password && (
          <ApiErrorNote error={pwErr} />
        )}
        <Notice>{pwOk}</Notice>
        <div>
          <button
            type="submit"
            className="btn"
            disabled={pwBusy || !pw.old_password || !pw.new_password}
          >
            {pwBusy ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-xl border border-sky-line bg-sky-soft px-[18px] py-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{planName} plan</span>
          <span className="text-sm text-ink-mid">
            {isFree
              ? "Upgrade for premium templates and no footer."
              : "Compare plans or change your subscription."}
          </span>
        </div>
        <Link to="/pricing" className="btn btn-p">
          View plans
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={signOut}>
          Sign out
        </button>
        {!confirmDelete && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete account
          </button>
        )}
      </div>

      {confirmDelete && (
        <div
          className="flex flex-col gap-3 rounded-xl border border-bad/40 bg-bad-bg/50 p-4"
          role="group"
          aria-labelledby="del-heading"
        >
          <p id="del-heading" className="text-[15px] font-semibold text-bad">
            Delete your account?
          </p>
          <p className="text-sm text-ink-mid">
            This permanently deletes your account and signs you out. It cannot
            be undone.
          </p>
          <ApiErrorNote error={delErr} />
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-danger"
              onClick={deleteAccount}
              disabled={delBusy}
            >
              {delBusy ? "Deleting…" : "Yes, delete my account"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setConfirmDelete(false);
                setDelErr(null);
              }}
              disabled={delBusy}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </Section>
  );
}
