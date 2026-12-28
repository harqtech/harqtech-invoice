import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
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
import { CURRENCIES, inDays, money, today, uid } from "../lib.js";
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
  IconCheck,
  IconClose,
  IconDownload,
  IconMore,
  IconPlus,
  IconPrint,
  IconSend,
  IconShare,
  IconTrash,
} from "../components/icons.jsx";

/* ------------------------------------------------------------------ */
/* Helpers (kept private to this file)                                 */
/* ------------------------------------------------------------------ */

// The API types some booleans as strings; accept every plausible spelling.
const yes = (v) => v === true || v === 1 || v === "true" || v === "True";

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
// Never negative: matches what docBody() sends to the server.
const pos = (v) => Math.max(0, num(v));
const dec = (v, places) => pos(v).toFixed(places);
// "1.000" -> "1", "1200.00" -> "1200" for friendlier inputs.
const plain = (v) => (v === "" || v == null ? "" : String(num(v)));

const fmt = (n, currency) => {
  try {
    return money(n, currency);
  } catch {
    return `${currency || ""} ${num(n).toFixed(2)}`.trim();
  }
};

const addressLines = (o) =>
  o
    ? [
        o.address_line1,
        o.address_line2,
        [o.city, o.state, o.postal_code].filter(Boolean).join(", "),
        o.country,
      ].filter(Boolean)
    : [];

const CUST_FIELDS = ["name", "email", "phone", "address_line1", "city", "state"];
const blankCust = () =>
  Object.fromEntries(CUST_FIELDS.map((k) => [k, ""]));
const custBody = (c) =>
  Object.fromEntries(CUST_FIELDS.map((k) => [k, (c[k] || "").trim()]));
const hasCust = (c) => CUST_FIELDS.some((k) => (c[k] || "").trim());

const emptyItem = () => ({
  key: uid(),
  description: "",
  quantity: "1",
  unit_price: "",
});

function blankForm(business, template, customer) {
  const days = Number.isInteger(business?.default_payment_terms_days)
    ? business.default_payment_terms_days
    : 14;
  return {
    number: "",
    payment: "pending",
    issue_date: today(),
    due_date: inDays(days),
    currency: business?.default_currency || "USD",
    template: template || "",
    custMode: "existing",
    customer: customer || "",
    cust: blankCust(),
    items: [emptyItem()],
    discount_type: "percent",
    discount_value: "0",
    tax_label: business?.default_tax_label || "Tax",
    tax_rate: plain(business?.default_tax_rate) || "0",
    notes: business?.default_notes || "",
    terms: business?.default_terms || "",
    sig: sigNew(business),
  };
}

function fromInvoice(inv) {
  const snap =
    inv.customer_snapshot && typeof inv.customer_snapshot === "object"
      ? inv.customer_snapshot
      : {};
  const cust = Object.fromEntries(
    CUST_FIELDS.map((k) => [k, snap[k] ? String(snap[k]) : ""]),
  );
  const items = (Array.isArray(inv.items) ? inv.items : []).map((it) => ({
    key: it.id || uid(),
    description: it.description || "",
    quantity: plain(it.quantity),
    unit_price: plain(it.unit_price),
  }));
  return {
    number: inv.number || "",
    payment: inv.status === "paid" ? "paid" : "pending",
    issue_date: inv.issue_date || today(),
    due_date: inv.due_date || "",
    currency: inv.currency || "USD",
    template: inv.template || "",
    custMode: !inv.customer && hasCust(cust) ? "new" : "existing",
    customer: inv.customer || "",
    cust,
    items: items.length ? items : [emptyItem()],
    discount_type: inv.discount_type === "fixed" ? "fixed" : "percent",
    discount_value: plain(inv.discount_value) || "0",
    tax_label: inv.tax_label || "Tax",
    tax_rate: plain(inv.tax_rate) || "0",
    notes: inv.notes || "",
    terms: inv.terms || "",
    sig: sigFromDoc(inv),
  };
}

// A row counts once anything is typed into its description or price.
const isUsed = (it) => it.description.trim() || num(it.unit_price) > 0;

/** Fields shared by the preview, create and update requests. */
function docBody(f, business) {
  const b = {
    issue_date: f.issue_date,
    currency: f.currency,
    tax_label: f.tax_label.trim() || "Tax",
    tax_rate: dec(f.tax_rate, 2),
    discount_type:
      f.discount_type === "fixed"
        ? "fixed"
        : num(f.discount_value) > 0
          ? "percent"
          : "none",
    discount_value: dec(f.discount_value, 2),
    notes: f.notes,
    terms: f.terms,
    template: f.template || null,
    ...sigFields(f.sig, business),
    items: f.items.filter(isUsed).map((it) => ({
      description: it.description.trim(),
      quantity: dec(it.quantity, 3),
      unit_price: dec(it.unit_price, 2),
    })),
  };
  if (f.number.trim()) b.number = f.number.trim();
  if (f.due_date) b.due_date = f.due_date;
  return b;
}

function calc(f) {
  const subtotal = f.items.reduce(
    (s, it) => s + pos(it.quantity) * pos(it.unit_price),
    0,
  );
  const discount =
    f.discount_type === "fixed"
      ? Math.min(pos(f.discount_value), subtotal)
      : Math.min(subtotal * (pos(f.discount_value) / 100), subtotal);
  const tax = (subtotal - discount) * (pos(f.tax_rate) / 100);
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}

// The response of POST/GET actions is typed loosely; fall back to a refetch.
const asInvoice = async (res, id) =>
  res && typeof res === "object" && res.id
    ? res
    : request(`/invoices/${id}/`);

/** Validation errors for items come back as a list matching the rows sent. */
function itemErrors(err, form) {
  const raw = err?.details?.items;
  if (!raw) return { top: "", rows: {} };
  if (typeof raw === "string") return { top: raw, rows: {} };
  if (!Array.isArray(raw)) return { top: "", rows: {} };
  if (raw.every((x) => typeof x === "string"))
    return { top: raw.join(" "), rows: {} };
  const sent = form.items.filter(isUsed);
  const rows = {};
  raw.forEach((e, i) => {
    if (!e || typeof e !== "object" || !sent[i]) return;
    rows[sent[i].key] = Object.values(e)
      .flat()
      .map(String)
      .join(" ");
  });
  return { top: "", rows };
}

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                         */
/* ------------------------------------------------------------------ */

function Card({ title, aside, children }) {
  return (
    <section className="panel flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ActionError({ err, resend, onResend }) {
  if (!err) return null;
  if (err.code === "plan_limit")
    return (
      <ErrorNote error={err}>
        {err.message || "Your current plan does not allow this."}{" "}
        <Link to="/pricing" className="font-semibold underline">
          See plans and upgrade
        </Link>
      </ErrorNote>
    );
  if (err.code === "email_not_verified")
    return (
      <ErrorNote error={err}>
        Please verify your email address first. Open the link we sent to your
        inbox, then try again.{" "}
        {resend === "sent" ? (
          <span className="font-semibold">A new link is on its way.</span>
        ) : (
          <button
            type="button"
            className="font-semibold underline disabled:opacity-60"
            disabled={resend === "busy"}
            onClick={onResend}
          >
            {resend === "busy" ? "Sending…" : "Resend the email"}
          </button>
        )}
        {resend === "failed" && " We could not send it, try again later."}
      </ErrorNote>
    );
  const nonField = err.details?.non_field_errors;
  return (
    <ErrorNote error={err}>
      {err.message || "Something went wrong."}
      {err.details && !nonField && " Please check the highlighted fields."}
      {nonField && ` ${[].concat(nonField).join(" ")}`}
    </ErrorNote>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

/** Signed-in invoice generator: /app/invoices/new and /app/invoices/:id. */
export default function InvoiceEditor() {
  const { id } = useParams();
  // A fresh editor per invoice, so "New invoice" never inherits an old form.
  return <Editor key={id || "new"} id={id} />;
}

function Editor({ id }) {
  const { business, user } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // When we arrive here right after the first save, the invoice comes along
  // in the navigation state so the page does not blink.
  const [boot] = useState(() => {
    const st = location.state;
    if (id && st?.invoice?.id === id) {
      const form = fromInvoice(st.invoice);
      return { inv: st.invoice, form, html: st.html || "", notice: st.notice };
    }
    if (id) return { inv: null, form: null, html: "", notice: "" };
    return {
      inv: null,
      form: blankForm(
        business,
        params.get("template"),
        params.get("customer"),
      ),
      html: "",
      notice: "",
    };
  });

  const [f, setF] = useState(boot.form);
  const [saved, setSaved] = useState(boot.inv);
  const [snap, setSnap] = useState(
    boot.inv && boot.form ? JSON.stringify(boot.form) : null,
  );
  const [loadErr, setLoadErr] = useState(null);
  // The customer's signature on this invoice, kept on this device.
  const [custSig, setCustSig] = useState(null);
  // Phones: secondary actions fold behind a More button in the bottom bar.
  const [moreOpen, setMoreOpen] = useState(false);

  const [templates, setTemplates] = useState(null);
  const [customers, setCustomers] = useState(null);
  const [custQ, setCustQ] = useState("");
  const [custLoadErr, setCustLoadErr] = useState(null);
  const [picked, setPicked] = useState(null);

  const [html, setHtml] = useState(boot.html);
  const [previewErr, setPreviewErr] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const seq = useRef(0);
  const frame = useRef(null);

  const [busy, setBusy] = useState("");
  const [err, setErr] = useState(null);
  const [custErr, setCustErr] = useState(null);
  const [notice, setNotice] = useState(boot.notice || "");
  const [resend, setResend] = useState("");
  const [tab, setTab] = useState("form");

  const [sendForm, setSendForm] = useState(null);
  const [sendErr, setSendErr] = useState(null);
  // "Send it yourself" panel: null, or { reason } (why our server could not send).
  const [diy, setDiy] = useState(null);
  // "Share invoice" panel (WhatsApp, Instagram, Facebook… as a PDF or picture).
  const [shareOpen, setShareOpen] = useState(false);

  const readOnly = yes(business?.is_read_only);
  const status = saved?.status || "draft";
  const isDraft = !saved || status === "draft";

  /* ---------- loading ---------- */

  // Drop the navigation state once used, so a refresh loads fresh data.
  useEffect(() => {
    if (location.state)
      nav(location.pathname + location.search, { replace: true, state: null });
  }, [location, nav]);

  useEffect(() => {
    if (!id || boot.inv) return;
    request(`/invoices/${id}/`)
      .then((inv) => {
        const form = fromInvoice(inv);
        setSaved(inv);
        setF(form);
        setSnap(JSON.stringify(form));
      })
      .catch(setLoadErr);
  }, [id, boot.inv]);

  useEffect(() => {
    if (!id) return undefined;
    let live = true;
    getCustomerSig("invoice", id).then((v) => live && setCustSig(v));
    return () => {
      live = false;
    };
  }, [id]);
  /** Saved invoices keep it at once; a new one keeps it when it is created. */
  const changeCustSig = async (v) => {
    if (saved?.id) await setCustomerSig("invoice", saved.id, v);
    setCustSig(v);
  };

  useEffect(() => {
    if (id) return;
    request("/invoices/next-number/")
      .then((r) => {
        const n = r?.number ?? r?.next_number;
        if (n) setF((p) => (p && !p.number ? { ...p, number: String(n) } : p));
      })
      .catch(() => {});
  }, [id]);

  const wantedTemplate = id ? null : params.get("template");
  useEffect(() => {
    const wanted = wantedTemplate;
    request("/templates/", { query: { type: "invoice" } })
      .then((r) => {
        const list = (Array.isArray(r) ? r : r?.results || []).filter(
          (t) => !t.doc_type || t.doc_type === "invoice" || t.doc_type === "both",
        );
        setTemplates(list);
        const picked = list.find((t) => t.id === wanted);
        if (wanted && (!picked || yes(picked.is_locked))) {
          setF((p) => (p && p.template === wanted ? { ...p, template: "" } : p));
          if (picked)
            setNotice(
              `The ${picked.name} template needs a paid plan, so the business default is used.`,
            );
        }
      })
      .catch(() => setTemplates([]));
  }, [wantedTemplate]);

  useEffect(() => {
    let live = true;
    const t = setTimeout(
      () => {
        request("/customers/", { query: { q: custQ.trim() } })
          .then((r) => {
            if (!live) return;
            setCustomers({
              count: r?.count ?? 0,
              results: Array.isArray(r?.results)
                ? r.results
                : Array.isArray(r)
                  ? r
                  : [],
            });
            setCustLoadErr(null);
          })
          .catch((e) => {
            if (live) setCustLoadErr(e);
          });
      },
      custQ ? 350 : 0,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [custQ]);

  /* ---------- derived ---------- */

  const dirty = !!f && (!saved || snap !== JSON.stringify(f));
  const sums = useMemo(() => (f ? calc(f) : null), [f]);
  const custList = (customers?.results || []).filter(
    (c) => !yes(c.is_archived) || c.id === f?.customer,
  );
  const selectedCustomer = f?.customer
    ? custList.find((c) => c.id === f.customer) ||
      (picked?.id === f.customer ? picked : null) ||
      (saved?.customer === f.customer &&
      saved.customer_snapshot &&
      typeof saved.customer_snapshot === "object"
        ? { ...saved.customer_snapshot, id: f.customer, fromSnapshot: true }
        : null)
    : null;
  const customerEmail =
    (f?.custMode === "new" ? f.cust.email : selectedCustomer?.email) ||
    saved?.customer_snapshot?.email ||
    "";

  const previewBody = useMemo(() => {
    if (!f) return null;
    const b = docBody(f, business);
    b.status =
      saved?.status === "draft" || !saved
        ? f.payment === "paid"
          ? "paid"
          : "draft"
        : f.payment === "paid"
          ? "paid"
          : saved.status === "overdue"
            ? "overdue"
            : "pending";
    if (f.custMode === "existing" && f.customer) b.customer = f.customer;
    else if (f.custMode === "new" && hasCust(f.cust))
      b.customer_details = custBody(f.cust);
    return b;
  }, [f, saved, business]);
  const hasItems = !!previewBody?.items.length;

  // Live preview, debounced: the server returns the exact HTML the PDF uses.
  useEffect(() => {
    if (!previewBody || !previewBody.items.length) return;
    const t = setTimeout(() => {
      const mine = ++seq.current;
      setPreviewBusy(true);
      request("/documents/preview/", {
        method: "POST",
        body: previewBody,
        as: "text",
      })
        .then(async (text) => {
          if (mine !== seq.current) return;
          const src = await signatureSrc(business?.signature_url);
          if (mine !== seq.current) return;
          let out = text;
          if (/^\s*\{/.test(text)) {
            try {
              const j = JSON.parse(text);
              out = j?.html ?? j?.content ?? "";
            } catch {
              /* plain HTML after all */
            }
          }
          setHtml(withSignatures(out, business, sigShownForBody(business, previewBody), src, custSig));
          setPreviewErr(null);
        })
        .catch((e) => {
          if (mine === seq.current) setPreviewErr(e);
        })
        .finally(() => {
          if (mine === seq.current) setPreviewBusy(false);
        });
    }, 400);
    return () => clearTimeout(t);
  }, [previewBody, business, custSig]);

  /* ---------- form updates ---------- */

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setCust = (k) => (e) =>
    setF((p) => ({ ...p, cust: { ...p.cust, [k]: e.target.value } }));
  const setItem = (key, k) => (e) =>
    setF((p) => ({
      ...p,
      items: p.items.map((it) =>
        it.key === key ? { ...it, [k]: e.target.value } : it,
      ),
    }));
  const addItem = () =>
    setF((p) => ({ ...p, items: [...p.items, emptyItem()] }));
  const removeItem = (key) =>
    setF((p) => {
      const items = p.items.filter((it) => it.key !== key);
      return { ...p, items: items.length ? items : [emptyItem()] };
    });

  /* ---------- saving ---------- */

  const clearMessages = () => {
    setErr(null);
    setCustErr(null);
    setNotice("");
  };

  /**
   * Create or update the invoice from the current form.
   * statusWanted: "draft" | "pending" | undefined (keep the current status).
   */
  async function persist(statusWanted) {
    let form = f;
    if (form.custMode === "new" && hasCust(form.cust)) {
      let c;
      try {
        c = await request("/customers/", {
          method: "POST",
          body: custBody(form.cust),
        });
      } catch (e) {
        setCustErr(e);
        throw e;
      }
      form = { ...form, custMode: "existing", customer: c.id };
      // Switch at once so a failed invoice save never creates the customer twice.
      setF((p) => ({ ...p, custMode: "existing", customer: c.id }));
      setCustomers((d) =>
        d ? { count: d.count + 1, results: [c, ...d.results] } : d,
      );
    }

    const body = {
      ...docBody(form, business),
      customer:
        form.custMode === "existing" && form.customer ? form.customer : null,
    };
    if (statusWanted) body.status = statusWanted;

    let inv = saved
      ? await request(`/invoices/${saved.id}/`, { method: "PATCH", body })
      : await request("/invoices/", { method: "POST", body });
    if (!saved && inv?.id && custSig) await setCustomerSig("invoice", inv.id, custSig).catch(() => {});

    if (inv.status && inv.status !== "draft") {
      if (form.payment === "paid" && inv.status !== "paid")
        inv = await asInvoice(
          await request(`/invoices/${inv.id}/mark-paid/`, { method: "POST" }),
          inv.id,
        );
      else if (form.payment === "pending" && inv.status === "paid")
        inv = await asInvoice(
          await request(`/invoices/${inv.id}/mark-pending/`, {
            method: "POST",
          }),
          inv.id,
        );
    }

    const done = { ...form, number: inv.number || form.number };
    setSaved(inv);
    setSnap(JSON.stringify(done));
    setF((p) => ({ ...p, number: done.number }));
    return inv;
  }

  // After the first save, move to the invoice's own URL so a refresh keeps it.
  const goToSaved = (inv, msg) =>
    nav(`/app/invoices/${inv.id}`, {
      replace: true,
      state: { invoice: inv, html, notice: msg },
    });

  const save = async (statusWanted, label) => {
    if (readOnly) return;
    const wasNew = !saved;
    clearMessages();
    setBusy(label);
    try {
      const inv = await persist(statusWanted);
      const msg =
        inv.status === "draft"
          ? "Draft saved."
          : wasNew || statusWanted === "pending"
            ? "Invoice finalized."
            : "Changes saved.";
      if (wasNew) return goToSaved(inv, msg);
      setNotice(msg);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy("");
    }
  };

  const downloadPdf = async () => {
    const wasNew = !saved;
    clearMessages();
    setBusy("pdf");
    try {
      let inv = saved;
      if (!readOnly && (!inv || dirty))
        inv = await persist(inv ? undefined : "draft");
      // The server's PDF, or the same design made in the browser if it cannot.
      await downloadDoc("invoice", inv, html, business);
      if (wasNew) return goToSaved(inv, "Saved as a draft and downloaded.");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy("");
    }
  };

  const print = () => {
    const run = () => {
      const w = frame.current?.contentWindow;
      if (!w) return;
      w.focus();
      w.print();
    };
    // Below xl the preview column is hidden on the Form tab, and some browsers
    // print a hidden iframe blank, so show the preview first.
    const wide = window.matchMedia?.("(min-width: 1280px)").matches;
    if (!wide && tab !== "preview") {
      setTab("preview");
      setTimeout(run, 60);
    } else run();
  };

  const markPaid = async () => {
    clearMessages();
    setBusy("paid");
    try {
      const inv = await asInvoice(
        await request(`/invoices/${saved.id}/mark-paid/`, { method: "POST" }),
        saved.id,
      );
      setSaved(inv);
      setF((p) => ({ ...p, payment: "paid" }));
      setSnap((s) => (s ? JSON.stringify({ ...JSON.parse(s), payment: "paid" }) : s));
      setNotice("Invoice marked as paid.");
    } catch (e) {
      setErr(e);
    } finally {
      setBusy("");
    }
  };

  const openSend = () => {
    setSendErr(null);
    setDiy(null);
    setShareOpen(false);
    setSendForm({ to: customerEmail, message: "", send_copy_to_me: false });
  };

  /** Open "Share invoice", saving first so the shared file matches the screen. */
  const openShare = async () => {
    setSendForm(null);
    if (dirty && !readOnly) {
      clearMessages();
      setBusy("share");
      try {
        await persist(undefined);
      } catch (e) {
        setErr(e);
        return;
      } finally {
        setBusy("");
      }
    }
    setShareOpen(true);
  };

  const sendEmail = async (e) => {
    e.preventDefault();
    clearMessages();
    setSendErr(null);
    setBusy("send");
    try {
      if (dirty && !readOnly) await persist(undefined);
      const body = {
        to: sendForm.to.trim(),
        send_copy_to_me: sendForm.send_copy_to_me,
      };
      if (sendForm.message.trim()) body.message = sendForm.message.trim();
      await request(`/invoices/${saved.id}/send/`, { method: "POST", body });
      const fresh = await request(`/invoices/${saved.id}/`).catch(() => null);
      if (fresh?.id) setSaved(fresh);
      setNotice(`Invoice sent to ${body.to}.`);
      setSendForm(null);
    } catch (e2) {
      if (e2.details && (e2.details.to || e2.details.message)) setSendErr(e2);
      else if (serverCouldNotSend(e2))
        // Our email service is down: offer their own email app or WhatsApp.
        setDiy({
          reason: `Our email service could not send this right now${
            e2.message ? ` (${e2.message.replace(/\.$/, "")})` : ""
          }. You can still send it yourself:`,
        });
      else setErr(e2);
    } finally {
      setBusy("");
    }
  };

  const resendVerification = () => {
    setResend("busy");
    request("/auth/resend-verification/", { method: "POST" })
      .then(() => setResend("sent"))
      .catch(() => setResend("failed"));
  };

  /* ---------- render ---------- */

  if (!f) {
    if (loadErr)
      return (
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-2xl font-extrabold tracking-tight lg:text-[30px]">
            Invoice
          </h1>
          <ErrorNote error={loadErr}>
            {loadErr.status === 404
              ? "We could not find this invoice. It may have been deleted."
              : loadErr.message}
          </ErrorNote>
          <div>
            <Link to="/app/invoices" className="btn">
              Back to invoices
            </Link>
          </div>
        </div>
      );
    return <Loading label="Loading invoice…" />;
  }

  const cur = f.currency;
  const itemErr = itemErrors(err, f);
  const lockedCount = (templates || []).filter((t) => yes(t.is_locked)).length;
  const currencyOptions = CURRENCIES.some((c) => c.code === cur)
    ? CURRENCIES
    : [{ code: cur, name: cur }, ...CURRENCIES];
  const bizAddress = addressLines(business);
  const working = !!busy;
  const unverified = user && user.is_email_verified === false;
  // The email for "send it yourself" (their own email app or WhatsApp).
  const mailSubject = emailSubject("invoice", saved?.number, business?.name);
  const mailText = emailText({
    kind: "invoice",
    number: saved?.number,
    customer: (f.custMode === "new" ? f.cust.name : selectedCustomer?.name) || saved?.customer_snapshot?.name,
    amount: sums ? fmt(sums.total, cur) : "",
    due: f.due_date,
    message: sendForm?.message?.trim(),
    business: business?.name,
  });
  const diyPdf = async () => {
    let inv = saved;
    if (dirty && !readOnly) inv = await persist(undefined);
    return docPdf("invoice", inv, html, business);
  };
  const shareImage = () => docImage("invoice", saved, html, business);
  const customerPhone =
    (f.custMode === "new" ? f.cust.phone : selectedCustomer?.phone) ||
    saved?.customer_snapshot?.phone ||
    "";
  const shareText = chatText({
    kind: "invoice",
    number: saved?.number,
    customer: (f.custMode === "new" ? f.cust.name : selectedCustomer?.name) || saved?.customer_snapshot?.name,
    amount: sums ? fmt(sums.total, cur) : "",
    due: f.due_date,
    business: business?.name,
  });

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-extrabold tracking-tight lg:text-[30px]">
            {saved ? `Edit ${saved.number || "invoice"}` : "New invoice"}
          </h1>
          <StatusChip status={status} />
          {saved && dirty && (
            <span className="text-[13px] text-ink-muted">Unsaved changes</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:gap-2 max-lg:border-t max-lg:border-line max-lg:bg-surface max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(12px,env(safe-area-inset-bottom))] max-lg:[&>*]:h-12 max-lg:[&>*]:shrink-0 max-lg:[&>*]:px-3">
          {saved && (
            <button
              type="button"
              className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
              onClick={openSend}
              disabled={working || readOnly}
            >
              <IconSend />
              Send by email
            </button>
          )}
          {saved && status !== "paid" && status !== "draft" && (
            <button
              type="button"
              className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
              onClick={markPaid}
              disabled={working || readOnly}
            >
              <IconCheck />
              {busy === "paid" ? "Marking…" : "Mark paid"}
            </button>
          )}
          {saved && (
            <button
              type="button"
              className={`btn ${
                isDraft
                  ? moreOpen
                    ? "max-lg:order-last max-lg:w-full"
                    : "max-lg:hidden"
                  : "max-lg:w-12 max-lg:!px-0"
              }`}
              onClick={openShare}
              disabled={working || !hasItems}
              aria-expanded={shareOpen}
              title="Share on WhatsApp, Instagram, Facebook…"
            >
              <IconShare />
              <span className={isDraft ? "" : "max-lg:sr-only"}>
                {busy === "share" ? "Saving…" : "Share"}
              </span>
            </button>
          )}
          {isDraft ? (
            <>
              <button
                type="button"
                className="btn max-lg:flex-1"
                onClick={() => save("draft", "draft")}
                disabled={working || readOnly}
              >
                {busy === "draft" ? "Saving…" : "Save as draft"}
              </button>
              <button
                type="button"
                className="btn btn-p max-lg:order-first max-lg:flex-1"
                onClick={() => save("pending", "final")}
                disabled={working || readOnly}
              >
                {busy === "final" ? "Saving…" : "Finalize"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-p max-lg:order-first max-lg:flex-1"
              onClick={() => save(undefined, "final")}
              disabled={working || readOnly || !dirty}
            >
              {busy === "final" ? "Saving…" : "Save changes"}
            </button>
          )}
          <button
            type="button"
            className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
            onClick={print}
            disabled={!(hasItems && html)}
          >
            <IconPrint />
            Print
          </button>
          <button
            type="button"
            className={`btn ${moreOpen ? "max-lg:order-last max-lg:w-full" : "max-lg:hidden"}`}
            onClick={downloadPdf}
            disabled={working || (readOnly && !saved) || (!saved && !hasItems)}
          >
            <IconDownload />
            {busy === "pdf" ? "Preparing…" : "Download PDF"}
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
        <p
          className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn"
          role="status"
        >
          This business is read-only on your current plan, so invoices cannot
          be saved or changed.{" "}
          <Link to="/pricing" className="font-semibold underline">
            Upgrade to edit again
          </Link>
        </p>
      )}
      {unverified && !err && (
        <p className="rounded-xl bg-sky-tint px-4 py-3 text-sm text-sky-deep">
          Verify your email address to save and send invoices. Check your inbox
          for the link.
        </p>
      )}
      <Notice>{notice}</Notice>
      <ActionError err={err} resend={resend} onResend={resendVerification} />

      {shareOpen && saved?.id && !dirty && (
        <ShareDoc
          key={snap}
          kind="invoice"
          fileBase={saved.number || "invoice"}
          getPdf={diyPdf}
          getImage={shareImage}
          text={shareText}
          whatsapp={whatsappNumber(customerPhone, cur)}
          onEmail={readOnly ? null : openSend}
          onClose={() => setShareOpen(false)}
        />
      )}

      {sendForm && (
        <form
          className="panel flex flex-col gap-4"
          onSubmit={sendEmail}
          aria-label="Send invoice by email"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold">Send by email</h2>
            <button
              type="button"
              className="text-sm font-semibold text-ink-muted underline"
              onClick={() => setSendForm(null)}
            >
              Cancel
            </button>
          </div>
          <ErrorNote error={sendErr} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="lbl sm:col-span-2">
              Recipient email
              <input
                className="in"
                type="email"
                required
                value={sendForm.to}
                onChange={(e) =>
                  setSendForm((s) => ({ ...s, to: e.target.value }))
                }
              />
              <FieldError error={sendErr} name="to" />
            </label>
            <label className="lbl sm:col-span-2">
              Message (optional)
              <textarea
                className="in"
                rows="3"
                maxLength={1000}
                value={sendForm.message}
                onChange={(e) =>
                  setSendForm((s) => ({ ...s, message: e.target.value }))
                }
              />
              <FieldError error={sendErr} name="message" />
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-ink-mid">
            <input
              type="checkbox"
              className="h-5 w-5 accent-sky-deep"
              checked={sendForm.send_copy_to_me}
              onChange={(e) =>
                setSendForm((s) => ({ ...s, send_copy_to_me: e.target.checked }))
              }
            />
            Send me a copy
          </label>
          <div>
            <button type="submit" className="btn btn-p" disabled={working}>
              <IconSend />
              {busy === "send" ? "Sending…" : "Send invoice"}
            </button>
          </div>
          {diy ? (
            <SendYourself
              reason={diy.reason}
              getPdf={diyPdf}
              fileName={pdfName("invoice", saved)}
              to={sendForm.to.trim()}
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

      {/* Phone / tablet: Form and Preview tabs */}
      <div className="flex gap-2 xl:hidden" role="group" aria-label="View">
        {["form", "preview"].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`h-11 flex-1 rounded-full border text-sm font-semibold capitalize ${tab === t ? "pill-on" : "border-line-strong bg-surface text-ink-mid"}`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* ---------------- Form ---------------- */}
        <section
          className={`${tab === "form" ? "flex" : "hidden"} min-w-0 flex-col gap-5 xl:flex`}
          aria-label="Invoice form"
        >
          <Card title="Template">
            {templates === null ? (
              <p className="text-sm text-ink-muted">Loading templates…</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2.5">
                  {[{ id: "", name: "Business default" }, ...templates].map(
                    (t) => {
                      const locked = yes(t.is_locked);
                      const on = f.template === t.id;
                      return (
                        <button
                          key={t.id || "default"}
                          type="button"
                          aria-pressed={on}
                          disabled={locked}
                          title={locked ? "Upgrade your plan to use this template" : undefined}
                          onClick={() =>
                            setF((p) => ({ ...p, template: t.id }))
                          }
                          className={`inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-sm font-semibold ${on ? "border-2 border-sky-brand bg-sky-tint" : "border border-field bg-surface"} ${locked ? "cursor-not-allowed text-ink-muted" : "cursor-pointer text-ink"}`}
                        >
                          {t.name}
                          {locked && (
                            <span className="rounded-full bg-sky-tint px-2 py-0.5 text-[11px] font-bold capitalize text-sky-deep">
                              {t.required_plan || "Pro"}
                            </span>
                          )}
                        </button>
                      );
                    },
                  )}
                </div>
                {lockedCount > 0 && (
                  <p className="text-[13px] text-ink-muted">
                    Templates with a plan badge need an upgrade.{" "}
                    <Link
                      to="/pricing"
                      className="font-semibold text-sky-deep underline"
                    >
                      See plans
                    </Link>
                  </p>
                )}
                <FieldError error={err} name="template" />
              </>
            )}
          </Card>

          <Card
            title="Your business"
            aside={
              <Link
                to="/app/settings"
                className="text-sm font-semibold text-sky-deep underline"
              >
                Change in Settings
              </Link>
            }
          >
            {business ? (
              <div className="flex flex-wrap items-start gap-4">
                {business.logo_url ? (
                  <img
                    src={business.logo_url}
                    alt={`${business.name} logo`}
                    className="h-[72px] w-[72px] rounded-[14px] border border-line object-contain"
                  />
                ) : (
                  <div
                    className="grid h-[72px] w-[72px] place-items-center rounded-[14px] bg-sky-deep font-display text-2xl font-extrabold text-white dark:text-navy"
                    aria-hidden="true"
                  >
                    {(business.name || "?").trim().charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5 text-sm text-ink-muted">
                  <span className="text-[15px] font-bold text-ink">
                    {business.name}
                  </span>
                  {business.email && <span>{business.email}</span>}
                  {business.phone && <span>{business.phone}</span>}
                  {bizAddress.map((l) => (
                    <span key={l}>{l}</span>
                  ))}
                  {business.tax_id && <span>Tax ID: {business.tax_id}</span>}
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No business profile yet.{" "}
                <Link to="/app/settings" className="font-semibold underline">
                  Add your business details
                </Link>
              </p>
            )}
          </Card>

          <Card
            title="Customer"
            aside={
              <div
                className="flex rounded-full border border-line bg-surface p-1 max-sm:w-full"
                role="group"
                aria-label="Customer source"
              >
                {[
                  ["existing", "Saved customer"],
                  ["new", "New customer"],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={f.custMode === v}
                    className={`seg h-9 whitespace-nowrap px-4 max-sm:flex-1 max-sm:px-2 max-sm:text-[13px] ${f.custMode === v ? "on" : ""}`}
                    onClick={() => setF((p) => ({ ...p, custMode: v }))}
                  >
                    {l}
                  </button>
                ))}
              </div>
            }
          >
            {f.custMode === "existing" ? (
              <div className="flex flex-col gap-3.5">
                {custLoadErr && <ErrorNote error={custLoadErr} />}
                {(custQ ||
                  (customers && customers.count > customers.results.length)) && (
                  <label className="lbl">
                    Search customers
                    <input
                      className="in"
                      type="search"
                      value={custQ}
                      placeholder="Name, company or email"
                      onChange={(e) => setCustQ(e.target.value)}
                    />
                  </label>
                )}
                {customers === null && !custLoadErr ? (
                  <p className="text-sm text-ink-muted">Loading customers…</p>
                ) : customers && !customers.count && !custQ && !f.customer ? (
                  <p className="text-sm text-ink-muted">
                    You have no saved customers yet.{" "}
                    <button
                      type="button"
                      className="font-semibold text-sky-deep underline"
                      onClick={() => setF((p) => ({ ...p, custMode: "new" }))}
                    >
                      Add a new customer
                    </button>
                  </p>
                ) : (
                  <label className="lbl">
                    Customer
                    <select
                      className="in"
                      value={f.customer}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPicked(custList.find((c) => c.id === v) || null);
                        setF((p) => ({ ...p, customer: v }));
                      }}
                    >
                      <option value="">No customer</option>
                      {selectedCustomer &&
                        !custList.some((c) => c.id === selectedCustomer.id) && (
                        <option value={f.customer}>
                          {selectedCustomer.name || "Current customer"}
                        </option>
                      )}
                      {custList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.company ? ` (${c.company})` : ""}
                        </option>
                      ))}
                    </select>
                    <FieldError error={err} name="customer" />
                  </label>
                )}
                {selectedCustomer && (
                  <div className="flex flex-col gap-0.5 rounded-xl bg-app px-4 py-3 text-sm text-ink-muted">
                    <span className="font-semibold text-ink">
                      {selectedCustomer.name}
                    </span>
                    {selectedCustomer.email && (
                      <span>{selectedCustomer.email}</span>
                    )}
                    {selectedCustomer.phone && (
                      <span>{selectedCustomer.phone}</span>
                    )}
                    {addressLines(selectedCustomer).map((l) => (
                      <span key={l}>{l}</span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="lbl sm:col-span-2">
                    Customer name
                    <input
                      className="in"
                      type="text"
                      value={f.cust.name}
                      onChange={setCust("name")}
                    />
                    <FieldError error={custErr} name="name" />
                  </label>
                  <label className="lbl">
                    Email
                    <input
                      className="in"
                      type="email"
                      value={f.cust.email}
                      onChange={setCust("email")}
                    />
                    <FieldError error={custErr} name="email" />
                  </label>
                  <label className="lbl">
                    Phone
                    <input
                      className="in"
                      type="tel"
                      value={f.cust.phone}
                      onChange={setCust("phone")}
                    />
                    <FieldError error={custErr} name="phone" />
                  </label>
                  <label className="lbl sm:col-span-2">
                    Street address
                    <input
                      className="in"
                      type="text"
                      value={f.cust.address_line1}
                      onChange={setCust("address_line1")}
                    />
                    <FieldError error={custErr} name="address_line1" />
                  </label>
                  <label className="lbl">
                    City
                    <input
                      className="in"
                      type="text"
                      value={f.cust.city}
                      onChange={setCust("city")}
                    />
                    <FieldError error={custErr} name="city" />
                  </label>
                  <label className="lbl">
                    State or region
                    <input
                      className="in"
                      type="text"
                      value={f.cust.state}
                      onChange={setCust("state")}
                    />
                    <FieldError error={custErr} name="state" />
                  </label>
                </div>
                <p className="text-[13px] text-ink-muted">
                  This customer is added to your customer list when you save
                  the invoice.
                </p>
                {custErr && !custErr.details && <ErrorNote error={custErr} />}
              </div>
            )}
          </Card>

          <Card title="Invoice details">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="lbl">
                Invoice number
                <input
                  className="in"
                  type="text"
                  maxLength={40}
                  value={f.number}
                  onChange={set("number")}
                />
                <FieldError error={err} name="number" />
              </label>
              <label className="lbl">
                Payment status
                <select
                  className="in"
                  value={f.payment}
                  onChange={set("payment")}
                >
                  <option value="pending">
                    {status === "overdue" ? "Overdue (unpaid)" : "Pending (unpaid)"}
                  </option>
                  <option value="paid">Paid</option>
                </select>
                {isDraft && f.payment === "paid" && (
                  <span className="text-xs font-normal text-ink-muted">
                    Marked as paid when you finalize.
                  </span>
                )}
              </label>
              <label className="lbl">
                Issue date
                <input
                  className="in"
                  type="date"
                  value={f.issue_date}
                  onChange={set("issue_date")}
                />
                <FieldError error={err} name="issue_date" />
              </label>
              <label className="lbl">
                Due date
                <input
                  className="in"
                  type="date"
                  min={f.issue_date || undefined}
                  value={f.due_date}
                  onChange={set("due_date")}
                />
                <FieldError error={err} name="due_date" />
              </label>
              <label className="lbl sm:col-span-2">
                Currency
                <select
                  className="in"
                  value={cur}
                  onChange={set("currency")}
                >
                  {currencyOptions.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}, {c.name}
                    </option>
                  ))}
                </select>
                <FieldError error={err} name="currency" />
              </label>
            </div>
          </Card>

          <Card title="Items">
            {itemErr.top && (
              <p className="text-xs text-bad">{itemErr.top}</p>
            )}
            <div className="cap hidden grid-cols-[minmax(0,1fr)_64px_96px_96px_44px] gap-2 sm:grid">
              <span>Description</span>
              <span>Qty</span>
              <span>Price</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            {f.items.map((it, i) => (
              <div key={it.key} className="flex flex-col gap-1">
                <div className="grid grid-cols-[72px_minmax(0,1fr)_minmax(0,auto)_44px] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_64px_96px_96px_44px] sm:items-center">
                  {/* Phones have no column header row, so each field shows its
                      own caption there; from sm up the caption is screen-reader only. */}
                  <label className="col-span-4 flex min-w-0 flex-col gap-1 sm:col-span-1">
                    <span className="cap sm:sr-only">
                      Description
                      <span className="sr-only"> for item {i + 1}</span>
                    </span>
                    <input
                      className="in"
                      type="text"
                      placeholder="Description"
                      maxLength={500}
                      value={it.description}
                      onChange={setItem(it.key, "description")}
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1">
                    <span className="cap sm:sr-only">
                      Qty
                      <span className="sr-only"> for item {i + 1}</span>
                    </span>
                    <input
                      className="in px-2"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      placeholder="Qty"
                      value={it.quantity}
                      onChange={setItem(it.key, "quantity")}
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1">
                    <span className="cap sm:sr-only">
                      Price
                      <span className="sr-only"> for item {i + 1}</span>
                    </span>
                    <input
                      className="in px-2"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      placeholder="Price"
                      value={it.unit_price}
                      onChange={setItem(it.key, "unit_price")}
                    />
                  </label>
                  <div className="flex min-h-12 flex-col justify-end gap-1 text-right sm:min-h-0">
                    <span className="cap sm:hidden">Amount</span>
                    <span className="flex h-12 items-center justify-end text-sm font-semibold sm:h-auto">
                      {fmt(pos(it.quantity) * pos(it.unit_price), cur)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove item ${i + 1}`}
                    onClick={() => removeItem(it.key)}
                    className="grid h-11 w-11 place-items-center rounded-[10px] text-ink-muted hover:bg-app"
                  >
                    <IconTrash />
                  </button>
                </div>
                {itemErr.rows[it.key] && (
                  <p className="text-xs text-bad">
                    {itemErr.rows[it.key]}
                  </p>
                )}
              </div>
            ))}
            <div>
              <button
                type="button"
                className="btn border-dashed border-sky-brand bg-sky-soft text-sky-deep hover:bg-sky-tint"
                onClick={addItem}
              >
                <IconPlus />
                Add item
              </button>
            </div>

            <dl className="ml-auto flex w-full max-w-[280px] flex-col gap-2 pt-2 text-sm">
              <div className="flex justify-between text-ink-muted">
                <dt>Subtotal</dt>
                <dd>{fmt(sums.subtotal, cur)}</dd>
              </div>
              {sums.discount > 0 && (
                <div className="flex justify-between text-ink-muted">
                  <dt>
                    Discount
                    {f.discount_type === "percent"
                      ? ` (${num(f.discount_value)}%)`
                      : ""}
                  </dt>
                  <dd>-{fmt(sums.discount, cur)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <dt>
                  {f.tax_label || "Tax"} ({num(f.tax_rate)}%)
                </dt>
                <dd>{fmt(sums.tax, cur)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t-2 border-sky-deep pt-2.5">
                <dt className="font-bold">Total due</dt>
                <dd className="font-display text-[22px] font-extrabold text-sky-deep">
                  {fmt(sums.total, cur)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card title="Discount, tax and notes">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="lbl">
                Discount type
                <select
                  className="in"
                  value={f.discount_type}
                  onChange={set("discount_type")}
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed amount ({cur})</option>
                </select>
                <FieldError error={err} name="discount_type" />
              </label>
              <label className="lbl">
                {f.discount_type === "fixed"
                  ? `Discount (${cur})`
                  : "Discount (%)"}
                <input
                  className="in"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={f.discount_value}
                  onChange={set("discount_value")}
                />
                <FieldError error={err} name="discount_value" />
              </label>
              <label className="lbl">
                Tax name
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
                Tax (%)
                <input
                  className="in"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={f.tax_rate}
                  onChange={set("tax_rate")}
                />
                <FieldError error={err} name="tax_rate" />
              </label>
              <label className="lbl sm:col-span-2">
                Notes
                <textarea
                  className="in resize-y"
                  rows="3"
                  value={f.notes}
                  onChange={set("notes")}
                />
                <FieldError error={err} name="notes" />
              </label>
              <label className="lbl sm:col-span-2">
                Payment terms
                <textarea
                  className="in resize-y"
                  rows="3"
                  value={f.terms}
                  onChange={set("terms")}
                />
                <FieldError error={err} name="terms" />
              </label>
            </div>
          </Card>

          {sigSupported(business) && (
            <Card
              title="Signatures"
              aside={
                <Link
                  to="/app/settings"
                  className="text-sm font-semibold text-sky-deep underline"
                >
                  Change in Settings
                </Link>
              }
            >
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
            </Card>
          )}
        </section>

        {/* ---------------- Preview ---------------- */}
        <aside
          className={`${tab === "preview" ? "flex" : "hidden"} min-w-0 flex-col gap-3.5 xl:sticky xl:top-6 xl:flex xl:self-start`}
          aria-label="Invoice preview"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold">Live preview</h2>
            <span className="text-[13px] text-ink-muted" aria-live="polite">
              {previewBusy ? "Updating…" : "Updates as you type"}
            </span>
          </div>

          {previewErr &&
            (previewErr.code === "plan_limit" ? (
              <ErrorNote error={previewErr}>
                {previewErr.message || "This needs a higher plan."}{" "}
                <Link to="/pricing" className="font-semibold underline">
                  See plans
                </Link>
              </ErrorNote>
            ) : (
              <ErrorNote error={previewErr}>
                The preview could not be updated: {previewErr.message}
              </ErrorNote>
            ))}

          {hasItems && html ? (
            <FitFrame
              ref={frame}
              title="Invoice preview"
              html={html}
              fixedClassName="h-[75vh] min-h-[560px]"
            />
          ) : (
            <div className="grid min-h-[360px] place-items-center rounded-xl border border-dashed border-line bg-surface px-6 text-center text-sm text-ink-muted">
              {hasItems
                ? "Loading preview…"
                : "Add an item with a description to see the live preview."}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className="btn btn-p h-12 flex-[1_1_180px]"
              onClick={downloadPdf}
              disabled={working || (readOnly && !saved) || (!saved && !hasItems)}
            >
              <IconDownload />
              {busy === "pdf" ? "Preparing…" : "Download PDF"}
            </button>
            <button
              type="button"
              className="btn h-12 flex-[1_1_120px]"
              onClick={print}
              disabled={!(hasItems && html)}
            >
              <IconPrint />
              Print
            </button>
          </div>
          {!saved && !readOnly && (
            <p className="text-[13px] text-ink-muted">
              Download PDF saves this invoice as a draft first.
            </p>
          )}
          {saved && dirty && !readOnly && (
            <p className="text-[13px] text-ink-muted">
              Download PDF saves your changes first.
            </p>
          )}
          <AdSlot placement="invoice-editor-below-preview" className="mt-2" />
        </aside>
      </div>
    </>
  );
}
