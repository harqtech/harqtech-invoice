import AdSlot from "../components/AdSlot.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import PublicHeader, { PublicFooter } from "../components/PublicHeader.jsx";
import { EmptyState, ErrorNote, Loading, PageHeader } from "../components/ui.jsx";
import { usePageMeta } from "../usePageMeta.js";

const FILTERS = [
  ["all", "All"],
  ["invoice", "Invoices"],
  ["receipt", "Receipts"],
  ["free", "Free"],
  ["pro", "Pro"],
];

// The API sends some booleans as strings ("true"/"false").
const yes = (v) => v === true || String(v).toLowerCase() === "true";
const isPremium = (t) =>
  yes(t?.is_premium) ||
  (!!t?.required_plan && String(t.required_plan).toLowerCase() !== "free");
const docType = (t) => String(t?.doc_type || "both").toLowerCase();
const forInvoices = (t) => docType(t) !== "receipt";
const forReceipts = (t) => docType(t) !== "invoice";

const planName = (t) => {
  const p = String(t?.required_plan || "").trim();
  return p && p.toLowerCase() !== "free"
    ? p[0].toUpperCase() + p.slice(1)
    : "Pro";
};

const accent = (t) => {
  const c = t?.default_config?.primary_color;
  return typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c) ? c : "#0369A1";
};

const usedFor = (t) =>
  docType(t) === "invoice"
    ? "For invoices."
    : docType(t) === "receipt"
      ? "For receipts."
      : "For invoices and receipts.";

function LockIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 018 0v4" />
    </svg>
  );
}

function Bar({ w = "100%" }) {
  return <div className="h-2 rounded bg-line" style={{ width: w }} />;
}

/** A simple drawn page, coloured with the template's accent colour. */
function Mock({ template, index }) {
  const c = accent(template);
  const slug = String(template?.slug || "").toLowerCase();
  // Shared frame only; padding, gap and border width are set per variant so
  // no two conflicting utilities ever meet on one element.
  const frame = "paper text-ink flex h-[300px] flex-col overflow-hidden rounded-lg bg-white";
  const paper = `${frame} gap-3 border border-line p-[18px]`;

  if (docType(template) === "receipt" || slug.includes("receipt")) {
    return (
      <div className="flex justify-center">
        <div className={`${paper} w-[190px] items-center`}>
          <div className="h-[30px] w-[30px] rounded-lg" style={{ background: c }} />
          <div className="h-2.5 w-20 rounded bg-ink" />
          <div className="self-stretch border-t border-dashed border-line-strong" />
          <div className="flex flex-col gap-3 self-stretch">
            <Bar />
            <Bar />
            <Bar w="70%" />
          </div>
          <div className="mt-auto self-stretch border-t border-dashed border-line-strong" />
          <div className="h-3 w-[70px] rounded" style={{ background: c }} />
        </div>
      </div>
    );
  }

  const styles = ["band", "modern", "minimal", "classic", "creative"];
  const known = styles.find((s) => slug.includes(s));
  const byName = {
    professional: "band",
    bold: "band",
    corporate: "band",
  };
  const style =
    known ||
    Object.keys(byName).map((k) => slug.includes(k) && byName[k]).find(Boolean) ||
    styles[index % styles.length];

  if (style === "band") {
    return (
      <div className={`${frame} border border-line`}>
        <div
          className="flex h-14 items-center justify-between px-[18px]"
          style={{ background: c }}
        >
          <div className="h-2.5 w-[60px] rounded bg-white" />
          <div className="h-2.5 w-10 rounded bg-white/60" />
        </div>
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="flex gap-5">
            <div className="flex flex-1 flex-col gap-1.5">
              <Bar w="60%" />
              <Bar w="80%" />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <Bar w="70%" />
            </div>
          </div>
          <Bar />
          <Bar />
          <Bar w="85%" />
          <div className="mt-auto h-4 w-[90px] self-end rounded" style={{ background: c }} />
        </div>
      </div>
    );
  }

  if (style === "minimal") {
    return (
      <div className={paper}>
        <div className="h-3 w-[90px] rounded" style={{ background: c }} />
        <div className="flex flex-col gap-1.5">
          <Bar w="40%" />
          <Bar w="55%" />
        </div>
        <div className="h-px" style={{ background: c }} />
        <Bar />
        <Bar />
        <Bar w="85%" />
        <Bar w="70%" />
        <div className="mt-auto h-3 w-20 self-end rounded" style={{ background: c }} />
      </div>
    );
  }

  if (style === "classic") {
    return (
      <div
        className={`${frame} items-center gap-3 border-[3px] border-double p-[18px]`}
        style={{ borderColor: c }}
      >
        <div className="h-3 w-[120px] rounded" style={{ background: c }} />
        <div className="h-2 w-[70px] rounded bg-line-strong" />
        <div className="h-px self-stretch" style={{ background: c }} />
        <div className="flex flex-col gap-3 self-stretch">
          <Bar />
          <Bar />
          <Bar w="80%" />
        </div>
        <div className="mt-auto h-px self-stretch" style={{ background: c }} />
        <div className="h-3 w-20 self-end rounded" style={{ background: c }} />
      </div>
    );
  }

  if (style === "creative") {
    return (
      <div className={`${paper} border-l-[10px]`} style={{ borderLeftColor: c }}>
        <div className="flex items-center justify-between">
          <div className="h-[34px] w-[34px] rounded-full" style={{ background: c }} />
          <div className="h-4 w-20 rounded-lg bg-navy" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Bar w="50%" />
          <Bar w="70%" />
        </div>
        <div className="flex gap-2">
          <div className="h-11 flex-1 rounded-[10px] bg-sky-tint" />
          <div className="h-11 flex-1 rounded-[10px] bg-sky-line" />
        </div>
        <Bar />
        <Bar w="80%" />
        <div className="mt-auto h-5 w-[100px] self-end rounded-[10px]" style={{ background: c }} />
      </div>
    );
  }

  // modern
  return (
    <div className={paper}>
      <div className="flex items-center justify-between">
        <div className="h-7 w-7 rounded-lg" style={{ background: c }} />
        <div className="h-3.5 w-[70px] rounded" style={{ background: c }} />
      </div>
      <div className="flex gap-5">
        <div className="flex flex-1 flex-col gap-1.5">
          <Bar w="60%" />
          <Bar w="80%" />
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <Bar w="70%" />
          <Bar w="50%" />
        </div>
      </div>
      <div className="h-0.5" style={{ background: c }} />
      <Bar />
      <Bar />
      <Bar w="85%" />
      <div className="mt-auto h-4 w-[90px] self-end rounded bg-sky-line" />
    </div>
  );
}

function Thumb({ template, index }) {
  const [broken, setBroken] = useState(false);
  const src = template?.thumbnail_url;
  return (
    <div className="rounded-xl bg-sky-soft p-5">
      {src && !broken ? (
        <img
          src={src}
          alt={`Preview of the ${template?.name || ""} template`}
          className="paper h-[300px] w-full rounded-lg border border-line bg-white object-contain"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      ) : (
        <Mock template={template} index={index} />
      )}
    </div>
  );
}

function CardAction({ template, inApp, filter }) {
  const premium = isPremium(template);
  if (inApp) {
    if (yes(template?.is_locked)) {
      return (
        <Link
          to="/pricing"
          className="btn w-full border-navy-ink text-navy-ink"
        >
          Unlock with {planName(template)}
        </Link>
      );
    }
    const receipt =
      docType(template) === "receipt" ||
      (filter === "receipt" && forReceipts(template));
    const to = `/app/${receipt ? "receipts" : "invoices"}/new?template=${encodeURIComponent(template.id)}`;
    return (
      <Link to={to} className="btn btn-p w-full">
        Use template
      </Link>
    );
  }
  if (premium) {
    return (
      <Link to="/register" className="btn w-full border-navy-ink text-navy-ink">
        Unlock with {planName(template)}
      </Link>
    );
  }
  return (
    <Link to="/create" className="btn btn-p w-full">
      Use template
    </Link>
  );
}

function TemplateCard({ template, index, inApp, filter }) {
  const premium = isPremium(template);
  return (
    <article
      data-reveal=""
      style={{ "--d": (index % 3) * 110 }}
      className="lift flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
    >
      <Thumb template={template} index={index} />
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 text-lg font-semibold">{template.name}</h2>
        {premium ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-white">
            <LockIcon />
            {planName(template)}
          </span>
        ) : (
          <span className="chip chip-paid">Free</span>
        )}
      </div>
      <p className="m-0 text-sm leading-normal text-ink-muted">{usedFor(template)}</p>
      <div className="mt-auto">
        <CardAction template={template} inApp={inApp} filter={filter} />
      </div>
    </article>
  );
}

function Gallery({ inApp }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const req = inApp
      ? request("/templates/")
      : request("/public/templates/", { auth: false });
    req
      .then((d) => {
        if (!live) return;
        setList(Array.isArray(d) ? d : Array.isArray(d?.results) ? d.results : []);
        setError(null);
      })
      .catch((e) => {
        if (!live) return;
        setError(e);
        setList(null);
      });
    return () => {
      live = false;
    };
  }, [inApp, attempt]);

  const items = list || [];
  const hasPremium = items.some(isPremium);
  const hasFree = items.some((t) => !isPremium(t));
  const filters = FILTERS.filter(
    ([k]) => (k !== "free" && k !== "pro") || (hasPremium && hasFree) || inApp,
  );
  const shown = items.filter((t) => {
    if (filter === "invoice") return forInvoices(t);
    if (filter === "receipt") return forReceipts(t);
    if (filter === "free") return !isPremium(t);
    if (filter === "pro") return isPremium(t);
    return true;
  });

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  return (
    <>
      <PageHeader
        plain={!inApp}
        title="Templates"
        subtitle={
          inApp
            ? "Pick a design for your invoices and receipts. Free templates are ready to use, Pro templates unlock on a paid plan."
            : "Pick a design for your invoices and receipts. Free templates are ready to use with a free account."
        }
      />

      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 max-md:w-[calc(100%+2rem)] md:mx-0 md:flex-wrap md:px-0 md:pb-0 [&>*]:shrink-0"
        role="group"
        aria-label="Filter templates"
      >
        {filters.map(([key, label]) => {
          const on = filter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => setFilter(key)}
              className={`h-10 cursor-pointer rounded-full border px-4 text-sm font-semibold ${
                on
                  ? "pill-on"
                  : "border-line-strong bg-surface text-ink-mid hover:bg-app"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <ErrorNote error={error}>
            {error.code === "email_not_verified"
              ? "Please verify your email address to use templates. Check your inbox for the link."
              : null}
          </ErrorNote>
          <button type="button" className="btn" onClick={retry}>
            Try again
          </button>
        </div>
      ) : list === null ? (
        <Loading label="Loading templates…" />
      ) : shown.length === 0 ? (
        <EmptyState
          title={items.length ? "No templates match this filter" : "No templates yet"}
          action={
            items.length ? (
              <button type="button" className="btn" onClick={() => setFilter("all")}>
                Show all templates
              </button>
            ) : null
          }
        >
          {items.length
            ? "Try another filter to see more designs."
            : "Templates will appear here once they are published."}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t, i) => (
            <TemplateCard
              key={t.id || t.slug || i}
              template={t}
              index={i}
              inApp={inApp}
              filter={filter}
            />
          ))}
        </div>
      )}

      <AdSlot placement="templates-gallery" />

      {!inApp && !error && list !== null && (
        <p className="text-sm text-ink-muted">
          Want premium templates and your own branding?{" "}
          <Link to="/register" className="font-semibold text-sky-deep underline">
            Create a free account
          </Link>{" "}
          or{" "}
          <Link to="/pricing" className="font-semibold text-sky-deep underline">
            see plans
          </Link>
          .
        </p>
      )}
    </>
  );
}

/** Help with choosing a design, under the gallery on the public page. */
function ChoosingHelp() {
  return (
    <section aria-labelledby="choosing" className="doc mt-6 max-w-3xl">
      <h2 id="choosing">Which template should you use?</h2>
      <p>
        Every template has the same parts in the same order: your business details and logo, the
        customer, the invoice number and dates, the items, the totals and how to pay. Customers know
        where to look, whichever design you pick. What changes is the look, so choose the one that
        feels like your business.
      </p>
      <ul>
        <li>
          <strong>Classic</strong>: a traditional, balanced layout with a clear header. A safe
          choice for any business, and a good fit for company and government customers.
        </li>
        <li>
          <strong>Minimal</strong>: plenty of white space and very little decoration. It suits
          designers, consultants, developers and other professional work.
        </li>
        <li>
          <strong>Bold</strong>: strong colour and large headings, for shops, food, fashion, beauty
          and events, where your brand should stand out.
        </li>
      </ul>
      <h2>Invoices and receipts that match</h2>
      <p>
        Each design works for both invoices and receipts. Use the same one for both, so a customer
        can tell your documents apart from anyone else's at a glance. Set a default design once, and
        every new invoice and receipt starts with it. You can still pick a different design for any
        single document.
      </p>
      <h2>Make it yours</h2>
      <p>
        Add your logo and business details once in Settings and they appear on every document. You
        can also add your signature, and a space for your customer to sign. Choose any currency, add
        VAT or a discount, and download a clean PDF or share it as a picture on WhatsApp.
      </p>
      <h2>Tips for a professional invoice</h2>
      <ul>
        <li>Keep your logo a modest size, so the total and due date stay easy to find.</li>
        <li>Describe each item clearly: “Logo design, 3 concepts” beats “Design work”.</li>
        <li>Put complete payment details on every invoice, and check them before you send.</li>
        <li>Send a PDF rather than a Word file, so the invoice looks the same on every phone.</li>
      </ul>
      <p>
        For more ideas, read our guide on{" "}
        <Link to="/guides/choose-an-invoice-design">choosing an invoice design that looks professional</Link>, or{" "}
        <Link to="/guides/how-to-write-an-invoice">how to write an invoice</Link> step by step.
      </p>
    </section>
  );
}

export default function Templates({ inApp = false }) {
  usePageMeta(
    "Invoice templates",
    "Free invoice and receipt templates: Classic, Minimal and Bold. Pick a design, add your logo and signature, and download a PDF.",
    "/templates",
  );
  if (inApp) return <Gallery inApp />;
  return (
    <div className="flex min-h-screen flex-col bg-app">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
        <Gallery inApp={false} />
        <ChoosingHelp />
      </main>
      <PublicFooter />
    </div>
  );
}
