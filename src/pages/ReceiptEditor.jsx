import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { request } from "../api.js";
import {
  chatText,
  docImage,
  docPdf,
  downloadDoc,
  emailSubject,
  emailText,
  pdfName,
  serverCouldNotSend,
  whatsappNumber,
} from "../docOut.js";
import { CURRENCIES, money, today } from "../lib.js";
import FieldError from "../components/FieldError.jsx";
import AdSlot from "../components/AdSlot.jsx";
import FitFrame from "../components/FitFrame.jsx";
import SendYourself from "../components/SendYourself.jsx";
import ShareDoc from "../components/ShareDoc.jsx";
import SignatureSwitches from "../components/SignatureSwitches.jsx";
import { getCustomerSig, setCustomerSig } from "../customerSignature.js";
import { ErrorNote, Loading, Notice, StatusChip } from "../components/ui.jsx";
import {
  sigFields,
  sigFromDoc,
  sigNew,
  sigShownForBody,
  sigSupported,
  signatureSrc,
  withSignatures,
} from "../signature.js";
import {
  IconClose,
  IconDownload,
  IconMore,
  IconPlus,
  IconPrint,
  IconSend,
  IconShare,
  IconTrash,
} from "../components/icons.jsx";

// PaymentMethodEnum and StatusD94Enum from the API schema.
const METHODS = [
  ["cash", "Cash"],
  ["card", "Card"],
  ["bank_transfer", "Bank transfer"],
  ["mobile_money", "Mobile money"],
  ["other", "Other"],
];
const STATUSES = [
  ["paid", "Paid"],
  ["pending", "Pending"],
  ["void", "Void"],
];
const DISCOUNTS = [
  ["none", "No discount"],
  ["percent", "Percent (%)"],
  ["fixed", "Fixed amount"],
];

const truthy = (v) => v === true || v === "true" || v === "True";
const str = (v, fallback = "") => (v == null ? fallback : String(v));
const dec = (v, fallback = "0") => {
  const s = str(v).trim();
  return s === "" ? fallback : s;
};
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function fmtMoney(value, currency) {
  try {
    return money(num(value), currency || "USD");
  } catch {
    return `${currency || ""} ${num(value).toFixed(2)}`.trim();
  }
}

const emptyItem = () => ({ description: "", quantity: "1", unit_price: "" });

function newForm(business) {
  return {
    number: "",
    status: "paid",
    customer: "",
    issue_date: today(),
    currency: business?.default_currency || "USD",
    payment_method: "cash",
    tax_label: business?.default_tax_label || "VAT",
    tax_rate: str(business?.default_tax_rate, "0"),
    discount_type: "none",
    discount_value: "0",
    notes: business?.default_notes || "",
    terms: business?.default_terms || "",
    template: business?.default_template || "",
    template_config: undefined,
    items: [emptyItem()],
    sig: sigNew(business),
  };
}

/** Receipt from the API -> form state. */
function toForm(r) {
  return {
    number: str(r?.number),
    status: r?.status || "paid",
    customer: r?.customer || "",
    issue_date: str(r?.issue_date),
    currency: r?.currency || "USD",
    payment_method: r?.payment_method || "cash",
    tax_label: str(r?.tax_label),
    tax_rate: str(r?.tax_rate, "0"),
    discount_type: r?.discount_type || "none",
    discount_value: str(r?.discount_value, "0"),
    notes: str(r?.notes),
    terms: str(r?.terms),
    template: r?.template || "",
    template_config: r?.template_config ?? undefined,
    items: Array.isArray(r?.items)
      ? r.items.map((i) => ({
          description: str(i.description),
          quantity: str(i.quantity, "1"),
          unit_price: str(i.unit_price),
        }))
      : [],
    sig: sigFromDoc(r),
  };
}

/** A form row is sent only when it has a description or a price. */
const isSent = (i) => Boolean(i.description.trim() || str(i.unit_price).trim());

/** Form state -> Receipt / PatchedReceipt body. */
function toPayload(f, editing, business) {
  const p = {
    status: f.status,
    currency: f.currency,
    payment_method: f.payment_method,
    tax_label: f.tax_label,
    tax_rate: dec(f.tax_rate),
    discount_type: f.discount_type,
    discount_value: f.discount_type === "none" ? "0" : dec(f.discount_value),
    notes: f.notes,
    terms: f.terms,
    ...sigFields(f.sig, business),
    items: f.items.filter(isSent).map((i) => ({
      description: i.description.trim(),
      quantity: dec(i.quantity, "1"),
      unit_price: dec(i.unit_price),
    })),
  };
  if (f.number.trim()) p.number = f.number.trim();
  if (f.issue_date) p.issue_date = f.issue_date;
  if (f.customer) p.customer = f.customer;
  else if (editing) p.customer = null;
  if (f.template) p.template = f.template;
  else if (editing) p.template = null;
  if (f.template_config !== undefined) p.template_config = f.template_config;
  return p;
}

/** Error from a field inside items[i], when the API returns per-row errors.
 * `i` is the index in the sent payload (blank rows are not sent). */
function itemError(err, i) {
  const rows = err?.details?.items;
  if (i < 0 || !Array.isArray(rows)) return "";
  const row = rows[i];
  if (!row || typeof row !== "object") return "";
  return Object.values(row)
    .flat()
    .map((m) => String(m))
    .join(" ");
}
/** Error on the items list as a whole (e.g. "at least one item"). */
function itemsError(err) {
  const v = err?.details?.items;
  if (!v) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v.every((m) => typeof m === "string"))
    return v.join(" ");
  if (typeof v === "object" && !Array.isArray(v))
    return Object.values(v).flat().join(" ");
  return "";
}

/** A plain copy of an error that survives router history state. */
function carry(e, prefix) {
  return {
    message: `${prefix} ${e?.message || ""}`.trim(),
    code: e?.code || "",
  };
}

/** ApiError with the plan_limit / email_not_verified special cases. */
function ApiNote({ error }) {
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

async function loadAllCustomers() {
  const all = [];
  for (let page = 1; page <= 10; page += 1) {
    const data = await request("/customers/", {
      query: { page: page > 1 ? page : undefined, ordering: "name" },
    });
    const rows = Array.isArray(data) ? data : data?.results || [];
    all.push(...rows);
    if (Array.isArray(data) || !data?.next) break;
  }
  return all;
}

function Editor({ id, seed, seedNotice, seedError, seedShare, initialTemplate }) {
  // Phones: secondary actions fold behind a More button in the bottom bar.
  const [moreOpen, setMoreOpen] = useState(false);
  const nav = useNavigate();
  const { business, user } = useAuth();
  const editing = Boolean(id);
  const readOnly = truthy(business?.is_read_only);
  // For the load below, which must not run again when the business refreshes.
  const businessRef = useRef(business);
  useEffect(() => {
    businessRef.current = business;
  }, [business]);

  // `boot` is the receipt handed over right after creating it (no refetch needed).
  const [boot] = useState(seed);
  const [rec, setRec] = useState(seed);
  const [f, setF] = useState(() =>
    seed
      ? toForm(seed)
      : editing
        ? toForm(null)
        : {
            ...newForm(business),
            ...(initialTemplate ? { template: initialTemplate } : {}),
          },
  );
  const [savedKey, setSavedKey] = useState(() =>
    seed ? JSON.stringify(toPayload(toForm(seed), true, business)) : null,
  );
  const [loading, setLoading] = useState(editing && !seed);
  // The customer's signature on this receipt, kept on this device.
  const [custSig, setCustSig] = useState(null);
  const [loadErr, setLoadErr] = useState(null);

  const [customers, setCustomers] = useState([]);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [templates, setTemplates] = useState([]);

  const [err, setErr] = useState(seedError || null);
  const [notice, setNotice] = useState(seedNotice || "");
  const [busy, setBusy] = useState(null); // 'save' | 'pdf' | 'send'
  const [tab, setTab] = useState("form");

  const [sendOpen, setSendOpen] = useState(false);
  const [send, setSend] = useState({ to: "", message: "", copy: false });
  const [sendErr, setSendErr] = useState(null);
  // "Send it yourself" panel: null, or { reason } (why our server could not send).
  const [diy, setDiy] = useState(null);
  // "Share receipt" panel (WhatsApp, Instagram, Facebook… as a PDF or picture).
  const [shareOpen, setShareOpen] = useState(Boolean(seedShare));

  // Load the receipt (edit mode), customers, templates and the next number.
  useEffect(() => {
    if (!id || boot) return undefined;
    let live = true;
    request(`/receipts/${id}/`)
      .then((r) => {
        if (!live) return;
        const form = toForm(r);
        setRec(r);
        setF(form);
        setSavedKey(JSON.stringify(toPayload(form, true, businessRef.current)));
        setLoading(false);
      })
      .catch((e) => {
        if (!live) return;
        setLoadErr(e);
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [id, boot]);

  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    getCustomerSig("receipt", id).then((v) => live && setCustSig(v));
    return () => {
      live = false;
    };
  }, [id]);
  /** Saved receipts keep it at once; a new one keeps it when it is created. */
  const changeCustSig = async (v) => {
    if (id) await setCustomerSig("receipt", id, v);
    setCustSig(v);
  };

  useEffect(() => {
    let live = true;
    loadAllCustomers()
      .then((rows) => live && setCustomers(rows))
      .catch(() => {})
      .finally(() => live && setCustomersLoaded(true));
    request("/templates/", { query: { type: "receipt" } })
      .then((list) => {
        if (!live) return;
        const rows = Array.isArray(list) ? list : list?.results || [];
        setTemplates(
          rows.filter(
            (t) =>
              !t.doc_type || t.doc_type === "receipt" || t.doc_type === "both",
          ),
        );
      })
      .catch(() => {});
    if (!id) {
      request("/receipts/next-number/")
        .then((r) => {
          const n = r?.number ?? r?.next_number;
          if (live && n)
            setF((p) => (p.number ? p : { ...p, number: String(n) }));
        })
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [id]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setItem = (i, k, v) =>
    setF((p) => ({
      ...p,
      items: p.items.map((it, n) => (n === i ? { ...it, [k]: v } : it)),
    }));

  const payload = useMemo(() => toPayload(f, editing, business), [f, editing, business]);
  // Form index of each row in payload.items, to place per-row server errors.
  const sentIdx = f.items
    .map((it, n) => (isSent(it) ? n : -1))
    .filter((n) => n >= 0);
  const payloadKey = JSON.stringify(payload);
  const dirty = payloadKey !== savedKey;

  const customer = customers.find((c) => c.id === f.customer);
  const snapshot =
    rec?.customer_snapshot && typeof rec.customer_snapshot === "object"
      ? rec.customer_snapshot
      : null;
  const customerEmail =
    customer?.email || (f.customer === rec?.customer ? snapshot?.email : "");

  // Live preview: the server returns the exact HTML the PDF will use.
  const previewBody = useMemo(() => {
    const { customer: c, ...rest } = payload;
    const body = { ...rest };
    if (body.template === null) delete body.template;
    if (c) {
      body.customer = c;
      const src = customer || (c === rec?.customer ? snapshot : null);
      if (src) {
        const details = {};
        [
          "name",
          "company",
          "email",
          "phone",
          "address_line1",
          "address_line2",
          "city",
          "state",
          "postal_code",
          "country",
          "tax_id",
        ].forEach((k) => {
          if (src[k]) details[k] = String(src[k]);
        });
        body.customer_details = details;
      }
    }
    if (rec?.invoice_number) body.invoice_number = rec.invoice_number;
    return body;
  }, [payload, customer, snapshot, rec]);
  const previewKey = JSON.stringify(previewBody);
  const hasItems = payload.items.some((i) => i.description);

  const [preview, setPreview] = useState({ key: "", html: "", error: null });
  useEffect(() => {
    if (!hasItems) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      const body = JSON.parse(previewKey);
      request("/documents/receipt-preview/", {
        method: "POST",
        body,
        as: "text",
      })
        .then(async (text) => {
          if (!live) return;
          const src = await signatureSrc(business?.signature_url);
          if (!live) return;
          let html = text;
          if (/^\s*\{/.test(text)) {
            try {
              const j = JSON.parse(text);
              html = j?.html ?? j?.content ?? "";
            } catch {
              /* plain HTML after all */
            }
          }
          html = withSignatures(html, business, sigShownForBody(business, body), src, custSig);
          setPreview({ key: previewKey, html, error: null });
        })
        .catch(
          (error) =>
            live && setPreview((p) => ({ ...p, key: previewKey, error })),
        );
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [previewKey, hasItems, business, custSig]);
  const previewing = hasItems && preview.key !== previewKey;

  const frame = useRef(null);

  // ---- actions ----
  /** Save. For a new receipt, `afterCreate(r)` runs before moving to the
   * receipt's own URL (which remounts this editor) and may return
   * { notice, error } to show there. */
  const save = async (afterCreate) => {
    setBusy("save");
    setErr(null);
    setNotice("");
    try {
      if (editing) {
        const r = await request(`/receipts/${id}/`, {
          method: "PATCH",
          body: payload,
        });
        const form = toForm(r);
        setRec(r);
        setF(form);
        setSavedKey(JSON.stringify(toPayload(form, true, business)));
        setNotice("Receipt saved.");
        return r;
      }
      const r = await request("/receipts/", { method: "POST", body: payload });
      if (r?.id && custSig) await setCustomerSig("receipt", r.id, custSig).catch(() => {});
      if (r?.id) {
        const extra =
          (typeof afterCreate === "function" && (await afterCreate(r))) || {};
        nav(`/app/receipts/${r.id}`, {
          replace: true,
          state: {
            receipt: r,
            notice: extra.notice || "Receipt saved.",
            error: extra.error || null,
            share: Boolean(extra.share),
          },
        });
      }
      return r;
    } catch (e) {
      setErr(e);
      return null;
    } finally {
      setBusy(null);
    }
  };

  /** The saved receipt, saving first when there are unsaved changes. */
  const ensureSaved = async () => {
    if (rec && !dirty) return rec;
    if (readOnly) return rec;
    return save();
  };

  /** Download the PDF of a saved receipt. Returns the error, if any. */
  const downloadPdf = async (r) => {
    setBusy("pdf");
    setErr(null);
    try {
      // The server's PDF, or the same design made in the browser if it cannot.
      await downloadDoc("receipt", r, preview.html, business);
      return null;
    } catch (e) {
      setErr(e);
      return e;
    } finally {
      setBusy(null);
    }
  };

  const pdf = async () => {
    if (!editing && !readOnly) {
      // Create, download, then move to the new receipt's URL.
      await save(async (r) => {
        const e = await downloadPdf(r);
        return e
          ? {
              error: carry(
                e,
                "The receipt was saved, but the PDF could not be downloaded.",
              ),
            }
          : null;
      });
      return;
    }
    const r = await ensureSaved();
    if (r?.id) await downloadPdf(r);
  };

  const print = () => {
    // On phones the preview may be on the hidden tab: show it, then print.
    setTab("preview");
    requestAnimationFrame(() => {
      try {
        const w = frame.current?.contentWindow;
        w.focus();
        w.print();
      } catch {
        window.print();
      }
    });
  };

  const openSend = () => {
    setSend((s) => ({ ...s, to: s.to || customerEmail || "" }));
    setSendErr(null);
    setDiy(null);
    setShareOpen(false);
    setSendOpen(true);
  };

  /** Open "Share receipt", saving first so the shared file matches the screen. */
  const openShare = async () => {
    setSendOpen(false);
    setNotice("");
    if (!editing) {
      if (!readOnly) await save(() => ({ share: true }));
      return;
    }
    if (dirty && !readOnly && !(await save())) return;
    setShareOpen(true);
  };

  /** Email a saved receipt. Returns { notice } or { error }. */
  const deliver = async (r) => {
    setBusy("send");
    try {
      const body = { send_copy_to_me: send.copy };
      if (send.to.trim()) body.to = send.to.trim();
      if (send.message.trim()) body.message = send.message.trim();
      await request(`/receipts/${r.id}/send/`, { method: "POST", body });
      setSendOpen(false);
      const to = send.to.trim();
      const msg = `Receipt sent${to ? ` to ${to}` : ""}.`;
      setNotice(msg);
      return { notice: msg };
    } catch (e2) {
      if (serverCouldNotSend(e2) && !(e2.details && (e2.details.to || e2.details.message))) {
        // Our email service is down: offer their own email app or WhatsApp.
        setDiy({
          reason: `Our email service could not send this right now${
            e2.message ? ` (${e2.message.replace(/\.$/, "")})` : ""
          }. You can still send it yourself:`,
        });
        return {};
      }
      setSendErr(e2);
      return { error: e2 };
    } finally {
      setBusy(null);
    }
  };

  const sendNow = async (e) => {
    e.preventDefault();
    setSendErr(null);
    setNotice("");
    if (!editing && !readOnly) {
      // Create, send, then move to the new receipt's URL.
      await save(async (r) => {
        const res = await deliver(r);
        return res.error
          ? {
              error: carry(
                res.error,
                "The receipt was saved, but it could not be sent.",
              ),
            }
          : res;
      });
      return;
    }
    const r = await ensureSaved();
    if (!r?.id) return;
    const res = await deliver(r);
    if (res.notice)
      request(`/receipts/${r.id}/`)
        .then((fresh) => setRec(fresh))
        .catch(() => {});
  };

  // ---- derived display values ----
  const currencies = CURRENCIES.some((c) => c.code === f.currency)
    ? CURRENCIES
    : [{ code: f.currency, name: f.currency }, ...CURRENCIES];
  const subtotal = payload.items.reduce(
    (s, i) => s + num(i.quantity) * num(i.unit_price),
    0,
  );
  const discount =
    f.discount_type === "percent"
      ? (subtotal * num(f.discount_value)) / 100
      : f.discount_type === "fixed"
        ? num(f.discount_value)
        : 0;
  const taxable = Math.max(subtotal - discount, 0);
  const total = taxable + (taxable * num(f.tax_rate)) / 100;
  const customerMissing =
    f.customer && !customer && customersLoaded && f.customer === rec?.customer;

  if (loading) return <Loading label="Loading receipt…" />;
  if (loadErr) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-extrabold tracking-tight lg:text-[30px]">
          Receipt
        </h1>
        <ApiNote
          error={
            loadErr.status === 404
              ? {
                  message:
                    "This receipt was not found. It may have been deleted.",
                }
              : loadErr
          }
        />
        <div>
          <Link to="/app/receipts" className="btn">
            Back to receipts
          </Link>
        </div>
      </div>
    );
  }

  const disabled = Boolean(busy);
  const title = editing ? `Receipt ${rec?.number || ""}`.trim() : "New receipt";
  // The email for "send it yourself" (their own email app or WhatsApp).
  const mailSubject = emailSubject("receipt", rec?.number, business?.name);
  const mailText = emailText({
    kind: "receipt",
    number: rec?.number,
    customer: customer?.name || snapshot?.name,
    amount: fmtMoney(total, f.currency),
    message: send.message.trim(),
    business: business?.name,
  });
  const diyPdf = async () => {
    const r = await ensureSaved();
    if (!r?.id) throw new Error("Save the receipt first.");
    return docPdf("receipt", r, preview.html, business);
  };
  // What "Share receipt" sends: the on-screen design, when it is up to date.
  const shownHtml = preview.key === previewKey ? preview.html : "";
  const shareImage = () => docImage("receipt", rec, shownHtml, business);
  const customerPhone =
    customer?.phone || (f.customer === rec?.customer ? snapshot?.phone : "");
  const shareText = chatText({
    kind: "receipt",
    number: rec?.number,
    customer: customer?.name || snapshot?.name,
    amount: fmtMoney(!dirty && rec?.total != null ? rec.total : total, f.currency),
    business: business?.name,
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            to="/app/receipts"
            className="text-sm font-semibold text-sky-deep hover:underline"
          >
            ← All receipts
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight lg:text-[30px]">
              {title}
            </h1>
            <StatusChip status={f.status} />
          </div>
          {editing && rec?.invoice_number && (
            <p className="text-sm text-ink-muted">
              For invoice {rec.invoice_number}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:gap-2 max-lg:border-t max-lg:border-line max-lg:bg-surface max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(12px,env(safe-area-inset-bottom))] max-lg:[&>*]:h-12 max-lg:[&>*]:shrink-0 max-lg:[&>*]:px-3">
          <button
            type="button"
            className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
            onClick={print}
            disabled={!hasItems || !preview.html}
          >
            <IconPrint size={18} />
            Print
          </button>
          <button
            type="button"
            className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
            onClick={pdf}
            disabled={disabled || (!rec && readOnly)}
          >
            <IconDownload size={18} />
            {busy === "pdf" ? "Preparing…" : "Download PDF"}
          </button>
          {editing && (
            <button
              type="button"
              className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
              onClick={openSend}
              disabled={disabled || readOnly}
              aria-expanded={sendOpen}
            >
              <IconSend size={18} />
              Send by email
            </button>
          )}
          <button
            type="button"
            className="btn max-lg:w-12 max-lg:!px-0"
            onClick={openShare}
            disabled={disabled || !hasItems || (!rec && readOnly)}
            aria-expanded={shareOpen}
            title="Share on WhatsApp, Instagram, Facebook…"
          >
            <IconShare size={18} />
            <span className="max-lg:sr-only">Share</span>
          </button>
          <button
            type="button"
            className="btn btn-p max-lg:order-first max-lg:flex-1"
            onClick={() => save()}
            disabled={disabled || readOnly || (editing && !dirty)}
          >
            {busy === "save"
              ? "Saving…"
              : editing && !dirty
                ? "Saved"
                : "Save receipt"}
          </button>
          <button
            type="button"
            className="btn w-12 !px-0 lg:hidden"
            aria-label={moreOpen ? "Hide more actions" : "More actions"}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
          >
            {moreOpen ? <IconClose /> : <IconMore />}
          </button>
        </div>
      </div>

      {readOnly && (
        <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">
          This business is read-only on your current plan, so receipts cannot be
          created or changed.{" "}
          <Link to="/pricing" className="font-semibold underline">
            Upgrade your plan
          </Link>
        </p>
      )}
      {user && user.is_email_verified === false && (
        <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">
          Verify your email address to save and send receipts. Check your inbox
          for the verification link.
        </p>
      )}
      <Notice>{notice}</Notice>
      <ApiNote error={err} />

      {shareOpen && rec?.id && !dirty && (
        <ShareDoc
          key={savedKey}
          kind="receipt"
          fileBase={rec.number || "receipt"}
          getPdf={diyPdf}
          getImage={shareImage}
          text={shareText}
          whatsapp={whatsappNumber(customerPhone, f.currency)}
          onEmail={readOnly ? null : openSend}
          onClose={() => setShareOpen(false)}
        />
      )}

      {sendOpen && (
        <form
          className="panel flex flex-col gap-4"
          onSubmit={sendNow}
          aria-label="Send receipt by email"
        >
          <h2 className="text-[17px] font-bold">Send by email</h2>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="lbl">
              To
              <input
                className="in"
                type="email"
                value={send.to}
                onChange={(e) => setSend({ ...send, to: e.target.value })}
                placeholder="customer@email.com"
              />
              <FieldError error={sendErr} name="to" />
            </label>
            <label className="lbl sm:col-span-2">
              Message (optional)
              <textarea
                className="in"
                rows={3}
                maxLength={1000}
                value={send.message}
                onChange={(e) => setSend({ ...send, message: e.target.value })}
              />
              <FieldError error={sendErr} name="message" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-ink-mid">
            <input
              type="checkbox"
              className="h-4 w-4 accent-sky-deep"
              checked={send.copy}
              onChange={(e) => setSend({ ...send, copy: e.target.checked })}
            />
            Send me a copy
          </label>
          <ApiNote error={sendErr} />
          {dirty && (
            <p className="text-sm text-ink-muted">
              Your changes will be saved before the receipt is sent.
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" className="btn btn-p" disabled={disabled}>
              <IconSend size={18} />
              {busy === "send" ? "Sending…" : "Send receipt"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setSendOpen(false)}
            >
              Cancel
            </button>
          </div>
          {diy ? (
            <SendYourself
              reason={diy.reason}
              getPdf={diyPdf}
              fileName={pdfName("receipt", rec)}
              to={send.to.trim()}
              subject={mailSubject}
              text={mailText}
            />
          ) : (
            <button
              type="button"
              className="self-start text-sm font-semibold text-sky-deep hover:underline"
              onClick={() => setDiy({ reason: "" })}
            >
              Or send it from your own email or WhatsApp
            </button>
          )}
        </form>
      )}

      {/* Phones and tablets: switch between the form and the preview. */}
      <div
        className="flex gap-2 xl:hidden"
        role="group"
        aria-label="Show form or preview"
      >
        {[
          ["form", "Form"],
          ["preview", "Preview"],
        ].map(([k, name]) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            className={
              tab === k
                ? "seg on border border-navy"
                : "seg border border-line-strong !bg-surface"
            }
            onClick={() => setTab(k)}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section
          className={`${tab === "form" ? "flex" : "hidden"} min-w-0 flex-col gap-5 xl:flex`}
          aria-label="Receipt details"
        >
          <fieldset disabled={readOnly} className="contents">
            <div className="panel flex flex-col gap-4">
              <h2 className="text-[17px] font-bold">Business and customer</h2>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="lbl">
                  Business name
                  <input
                    className="in bg-app"
                    type="text"
                    readOnly
                    value={business?.name || ""}
                  />
                </label>
                <label className="lbl">
                  Business phone
                  <input
                    className="in bg-app"
                    type="tel"
                    readOnly
                    value={business?.phone || ""}
                  />
                </label>
                <label className="lbl">
                  Customer
                  <select
                    className="in"
                    value={f.customer}
                    onChange={set("customer")}
                  >
                    <option value="">No customer</option>
                    {customerMissing && (
                      <option value={f.customer}>
                        {snapshot?.name || "Current customer"}
                      </option>
                    )}
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.company ? ` · ${c.company}` : ""}
                      </option>
                    ))}
                  </select>
                  <FieldError error={err} name="customer" />
                </label>
                <label className="lbl">
                  Customer email
                  <input
                    className="in bg-app"
                    type="email"
                    readOnly
                    value={customerEmail || ""}
                    placeholder={f.customer ? "No email on file" : ""}
                  />
                </label>
              </div>
              <p className="text-[13px] text-ink-muted">
                Business details come from{" "}
                <Link
                  to="/app/settings"
                  className="font-semibold text-sky-deep hover:underline"
                >
                  Settings
                </Link>
                .{" "}
                {customersLoaded && customers.length === 0
                  ? "You have no customers yet. "
                  : ""}
                <Link
                  to="/app/customers"
                  className="font-semibold text-sky-deep hover:underline"
                >
                  {customersLoaded && customers.length === 0
                    ? "Add a customer"
                    : "Manage customers"}
                </Link>
              </p>
            </div>

            <div className="panel flex flex-col gap-3.5">
              <h2 className="text-[17px] font-bold">Items</h2>
              <div className="cap hidden grid-cols-[minmax(0,1fr)_72px_112px_44px] gap-2 sm:grid">
                <span>Description</span>
                <span>Qty</span>
                <span>Price</span>
                <span />
              </div>
              {f.items.map((it, i) => {
                const rowErr = itemError(err, sentIdx.indexOf(i));
                return (
                  <div key={i} className="flex flex-col gap-1">
                    <div className="grid grid-cols-[72px_minmax(0,1fr)_44px] items-center gap-2 rounded-xl border border-line p-3 sm:grid-cols-[minmax(0,1fr)_72px_112px_44px] sm:rounded-none sm:border-0 sm:p-0">
                      <input
                        className="in col-span-3 sm:col-span-1"
                        type="text"
                        maxLength={500}
                        aria-label={`Item ${i + 1} description`}
                        placeholder="Item or service"
                        value={it.description}
                        onChange={(e) =>
                          setItem(i, "description", e.target.value)
                        }
                      />
                      <input
                        className="in !px-2"
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        aria-label={`Item ${i + 1} quantity`}
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) => setItem(i, "quantity", e.target.value)}
                      />
                      <input
                        className="in !px-2"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        aria-label={`Item ${i + 1} price`}
                        placeholder="0.00"
                        value={it.unit_price}
                        onChange={(e) =>
                          setItem(i, "unit_price", e.target.value)
                        }
                      />
                      <button
                        type="button"
                        aria-label={`Remove item ${i + 1}`}
                        title="Remove item"
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-ink-muted hover:bg-bad-bg hover:text-bad"
                        onClick={() =>
                          setF((p) => ({
                            ...p,
                            items: p.items.filter((_, n) => n !== i),
                          }))
                        }
                      >
                        <IconTrash />
                      </button>
                    </div>
                    {rowErr && (
                      <p className="text-xs text-bad">{rowErr}</p>
                    )}
                  </div>
                );
              })}
              {f.items.length === 0 && (
                <p className="text-sm text-ink-muted">
                  No items yet. Add what the customer paid for.
                </p>
              )}
              {itemsError(err) && (
                <p className="text-xs text-bad">{itemsError(err)}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  className="btn border-dashed border-sky-brand bg-sky-soft text-sky-deep hover:bg-sky-tint"
                  onClick={() =>
                    setF((p) => ({ ...p, items: [...p.items, emptyItem()] }))
                  }
                >
                  <IconPlus size={18} />
                  Add item
                </button>
                <p className="text-sm text-ink-muted">
                  Total{" "}
                  <span className="font-display text-lg font-extrabold text-sky-deep">
                    {fmtMoney(
                      !dirty && rec?.total != null ? rec.total : total,
                      f.currency,
                    )}
                  </span>
                </p>
              </div>
            </div>

            <div className="panel flex flex-col gap-4">
              <h2 className="text-[17px] font-bold">Payment</h2>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="lbl">
                  Receipt number
                  <input
                    className="in"
                    type="text"
                    maxLength={40}
                    value={f.number}
                    onChange={set("number")}
                    placeholder="Assigned when saved"
                  />
                  <FieldError error={err} name="number" />
                </label>
                <label className="lbl">
                  Date
                  <input
                    className="in"
                    type="date"
                    value={f.issue_date}
                    onChange={set("issue_date")}
                  />
                  <FieldError error={err} name="issue_date" />
                </label>
                <label className="lbl">
                  Payment method
                  <select
                    className="in"
                    value={f.payment_method}
                    onChange={set("payment_method")}
                  >
                    {METHODS.map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <FieldError error={err} name="payment_method" />
                </label>
                <label className="lbl">
                  Payment status
                  <select
                    className="in"
                    value={f.status}
                    onChange={set("status")}
                  >
                    {STATUSES.map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <FieldError error={err} name="status" />
                </label>
                <label className="lbl">
                  Currency
                  <select
                    className="in"
                    value={f.currency}
                    onChange={set("currency")}
                  >
                    {currencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                        {c.name && c.name !== c.code ? ` · ${c.name}` : ""}
                      </option>
                    ))}
                  </select>
                  <FieldError error={err} name="currency" />
                </label>
                <label className="lbl">
                  Template
                  <select
                    className="in"
                    value={f.template}
                    onChange={set("template")}
                  >
                    <option value="">Business default</option>
                    {templates.map((t) => {
                      const locked = truthy(t.is_locked);
                      return (
                        <option
                          key={t.id}
                          value={t.id}
                          disabled={locked && t.id !== f.template}
                        >
                          {t.name}
                          {locked ? " (upgrade to use)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <FieldError error={err} name="template" />
                </label>
              </div>
              {templates.some((t) => truthy(t.is_locked)) && (
                <p className="text-[13px] text-ink-muted">
                  Some templates need a paid plan.{" "}
                  <Link
                    to="/pricing"
                    className="font-semibold text-sky-deep hover:underline"
                  >
                    See plans
                  </Link>
                </p>
              )}
            </div>

            <div className="panel flex flex-col gap-4">
              <h2 className="text-[17px] font-bold">Tax, discount and notes</h2>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="lbl">
                  Tax label
                  <input
                    className="in"
                    type="text"
                    maxLength={30}
                    value={f.tax_label}
                    onChange={set("tax_label")}
                  />
                  <FieldError error={err} name="tax_label" />
                </label>
                <label className="lbl">
                  Tax rate (%)
                  <input
                    className="in"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    value={f.tax_rate}
                    onChange={set("tax_rate")}
                  />
                  <FieldError error={err} name="tax_rate" />
                </label>
                <label className="lbl">
                  Discount
                  <select
                    className="in"
                    value={f.discount_type}
                    onChange={set("discount_type")}
                  >
                    {DISCOUNTS.map(([v, name]) => (
                      <option key={v} value={v}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <FieldError error={err} name="discount_type" />
                </label>
                <label className="lbl">
                  Discount value
                  <input
                    className="in"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    disabled={f.discount_type === "none"}
                    value={f.discount_type === "none" ? "" : f.discount_value}
                    onChange={set("discount_value")}
                  />
                  <FieldError error={err} name="discount_value" />
                </label>
                <label className="lbl sm:col-span-2">
                  Notes
                  <textarea
                    className="in"
                    rows={2}
                    value={f.notes}
                    onChange={set("notes")}
                    placeholder="Thank you for your business."
                  />
                  <FieldError error={err} name="notes" />
                </label>
                <label className="lbl sm:col-span-2">
                  Terms
                  <textarea
                    className="in"
                    rows={2}
                    value={f.terms}
                    onChange={set("terms")}
                  />
                  <FieldError error={err} name="terms" />
                </label>
              </div>
            </div>

            {sigSupported(business) && (
              <div className="panel flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[17px] font-bold">Signatures</h2>
                  <Link
                    to="/app/settings"
                    className="text-sm font-semibold text-sky-deep underline"
                  >
                    Change in Settings
                  </Link>
                </div>
                <SignatureSwitches
                  business={business}
                  sig={f.sig}
                  onChange={(sig) => setF((p) => ({ ...p, sig }))}
                  disabled={readOnly}
                  custSig={custSig}
                  onCustSig={changeCustSig}
                />
                <FieldError error={err} name="show_signature" />
                <FieldError error={err} name="show_customer_signature" />
              </div>
            )}
          </fieldset>

          <div className="flex flex-wrap gap-2.5 xl:hidden">
            <button
              type="button"
              className="btn btn-p flex-[1_1_160px]"
              onClick={() => save()}
              disabled={disabled || readOnly || (editing && !dirty)}
            >
              {busy === "save"
                ? "Saving…"
                : editing && !dirty
                  ? "Saved"
                  : "Save receipt"}
            </button>
            <button
              type="button"
              className="btn flex-[1_1_120px]"
              onClick={() => setTab("preview")}
            >
              Show preview
            </button>
          </div>
        </section>

        <aside
          className={`${tab === "preview" ? "flex" : "hidden"} min-w-0 flex-col gap-3.5 xl:sticky xl:top-6 xl:flex`}
          aria-label="Receipt preview"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold">Receipt preview</h2>
            <span className="text-[13px] text-ink-muted" aria-live="polite">
              {previewing ? "Updating…" : "Updates as you type"}
            </span>
          </div>
          {preview.error && preview.key === previewKey && (
            <ApiNote error={preview.error} />
          )}
          {hasItems && preview.html ? (
            <FitFrame
              ref={frame}
              id="invoice-preview"
              title="Receipt preview"
              html={preview.html}
              fixedClassName="h-[760px]"
              className={`transition-opacity ${previewing ? "opacity-70" : ""}`}
            />
          ) : (
            <div className="grid h-[320px] place-items-center rounded-xl border border-dashed border-line bg-surface px-6 text-center text-sm text-ink-muted">
              {hasItems
                ? preview.error && preview.key === previewKey
                  ? "The preview could not be loaded."
                  : "Loading preview…"
                : "Add an item with a description to see the live preview."}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className="btn btn-p h-12 flex-[1_1_160px]"
              onClick={pdf}
              disabled={disabled || (!rec && readOnly)}
            >
              <IconDownload size={18} />
              {busy === "pdf" ? "Preparing…" : "Download PDF"}
            </button>
            <button
              type="button"
              className="btn h-12 flex-[1_1_100px]"
              onClick={print}
              disabled={!hasItems || !preview.html}
            >
              <IconPrint size={18} />
              Print
            </button>
          </div>
          {!rec && !readOnly && (
            <p className="text-[13px] text-ink-muted">
              Downloading the PDF saves the receipt first.
            </p>
          )}
          <AdSlot placement="receipt-editor-below-preview" className="mt-2" />
        </aside>
      </div>
    </>
  );
}

export default function ReceiptEditor() {
  const { id } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const handed = loc.state?.receipt;
  const seed = id && handed?.id === id ? handed : null;

  // Drop the handed-over receipt from history so a reload fetches fresh data.
  useEffect(() => {
    if (loc.state?.receipt)
      nav(loc.pathname + loc.search, { replace: true, state: null });
  }, [loc.state, loc.pathname, loc.search, nav]);

  return (
    <Editor
      key={id || "new"}
      id={id}
      seed={seed}
      seedNotice={seed ? loc.state?.notice : ""}
      seedError={seed ? loc.state?.error : null}
      seedShare={seed ? Boolean(loc.state?.share) : false}
      initialTemplate={
        id ? "" : new URLSearchParams(loc.search).get("template") || ""
      }
    />
  );
}
