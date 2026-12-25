import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { money, planCodeOf } from "../lib.js";
import PublicHeader, { PublicFooter } from "../components/PublicHeader.jsx";
import { ErrorNote, Loading } from "../components/ui.jsx";
import { usePageMeta } from "../usePageMeta.js";
import { usdFromNaira } from "../currency.js";

// Short product copy under each plan name, keyed by the plan code enum
// (free / business / pro). A plan with an unknown code simply shows none.
const TAGLINES = {
  free: "For trying it out and occasional invoices.",
  business: "For freelancers and businesses billing every week.",
  pro: "For growing companies, agencies and larger businesses.",
};

const FAQ = [
  [
    "Do I need an account?",
    "You can fill in an invoice and see the preview without one. To download the PDF, create a free account. It also lets you save drafts and customers.",
  ],
  [
    "Can I change plan later?",
    "Yes. You can upgrade at any time from this page. Your new plan starts as soon as the payment is confirmed.",
  ],
  [
    "How do I pay?",
    "Plans are paid in Nigerian naira through Paystack, by card, bank transfer or USSD. Cards from other countries work too: your bank converts the amount.",
  ],
  [
    "Which currencies can my invoices use?",
    "Any major currency, including USD, EUR, GBP, NGN and ZAR.",
  ],
  [
    "What happens when I reach the free plan's monthly limit?",
    "The free plan includes a set number of invoices and receipts each month, shown on the plan above. When you reach it, you can wait for the next month or upgrade to a paid plan for unlimited invoices and receipts.",
  ],
  [
    "What is the branding footer?",
    "Invoices and receipts on the free plan have a small \"Created with Harqtech Invoice\" line at the bottom. Paid plans remove it, so your documents carry only your own business name.",
  ],
  [
    "Can I manage more than one business?",
    "Yes, on the Pro plan. Each business profile has its own name, logo, contact details and invoice numbering, which suits owners with several brands or branches.",
  ],
  [
    "Do you give refunds?",
    "Our Refund policy, linked at the bottom of every page, explains when a payment can be refunded and how to ask for it.",
  ],
];

// Plans are paid through Paystack in naira: a new Paystack account in Nigeria
// only accepts NGN, so every price shown and every checkout uses it.
const PAY_CURRENCY = "NGN";

const periodLabel = (days) => {
  const d = Number(days);
  if (d === 30 || d === 31) return "/ month";
  if (d === 365 || d === 366) return "/ year";
  if (d === 7) return "/ week";
  if (d === 90) return "/ quarter";
  return d > 0 ? `/ ${d} days` : "";
};

const periodName = (days) => {
  const d = Number(days);
  if (d === 30 || d === 31) return "Monthly";
  if (d === 365 || d === 366) return "Yearly";
  if (d === 7) return "Weekly";
  if (d === 90) return "Quarterly";
  return `${d} days`;
};

// Big plan price: narrow symbol so NGN shows as ₦, no ".00" on whole amounts.
const price = (value, currency) => {
  const n = Number(value) || 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return money(n, currency);
  }
};

const limitLine = (n, noun) =>
  n == null ? `Unlimited ${noun}` : `Up to ${n} ${noun} per month`;

/** Positive bullets: the plan's own features list, or ones derived from its limits. */
function bulletsFor(plan) {
  let list = plan.features;
  if (typeof list === "string") list = list.split(/\r?\n/);
  if (Array.isArray(list)) {
    const clean = list
      .map((f) => (typeof f === "string" ? f : f?.text || f?.name || ""))
      .map((f) => f.trim())
      .filter(Boolean);
    if (clean.length) return clean;
  }
  const out = [];
  const inv = plan.max_invoices_per_month;
  const rec = plan.max_receipts_per_month;
  if (inv === undefined && rec === undefined) return out;
  if (inv === null && rec === null) out.push("Unlimited invoices and receipts");
  else {
    if (inv !== undefined) out.push(limitLine(inv, "invoices"));
    if (rec !== undefined) out.push(limitLine(rec, "receipts"));
  }
  if (plan.max_businesses > 1)
    out.push(`Up to ${plan.max_businesses} business profiles`);
  if (plan.can_manage_customers) out.push("Saved customers");
  if (plan.can_track_payments) out.push("Payment tracking");
  if (plan.show_branding_footer === false) out.push("No Harqtech footer");
  if (plan.show_ads === false) out.push("No ads");
  return out;
}

/** Grey "minus" bullets for what the plan still includes that people may not want. */
function minusesFor(plan) {
  const out = [];
  if (plan.show_branding_footer === true)
    out.push("Harqtech footer on documents");
  if (plan.show_ads === true) out.push("Ads shown in the app");
  return out;
}

const CHECKOUT_URL_KEYS = [
  "authorization_url",
  "checkout_url",
  "payment_url",
  "redirect_url",
  "url",
  "link",
];
function checkoutUrl(res) {
  for (const src of [res, res?.data]) {
    for (const k of CHECKOUT_URL_KEYS) {
      if (typeof src?.[k] === "string" && /^https?:\/\//.test(src[k]))
        return src[k];
    }
  }
  return null;
}

function Check() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-px shrink-0 text-sky-deep"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

function Minus() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
      className="mt-px shrink-0 text-ink-faint"
    >
      <path d="M6 12h12" />
    </svg>
  );
}

function PlanCard({ plan, currency, isCurrent, action, d = 0 }) {
  const featured = plan.code === "business";
  const amount = currency === "NGN" ? plan.price_ngn : plan.price_usd;
  const bullets = bulletsFor(plan);
  const minuses = minusesFor(plan);
  return (
    <article
      data-reveal=""
      style={{ "--d": d }}
      className={`lift relative flex flex-col gap-5 rounded-[20px] bg-surface p-6 sm:p-8 ${
        featured
          ? "border-2 border-sky-brand shadow-[0_16px_40px_rgba(3,105,161,0.14)]"
          : "border border-line shadow-[0_1px_2px_rgba(16,24,40,0.05)]"
      }`}
    >
      {featured && (
        <span className="absolute -top-3.5 left-6 rounded-full bg-navy px-3 py-1.5 text-xs font-semibold text-white sm:left-8">
          Most popular
        </span>
      )}
      <div className="flex flex-col gap-1.5">
        <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold">
          {plan.name}
          {isCurrent && <span className="chip chip-paid">Your plan</span>}
        </h2>
        {TAGLINES[plan.code] && (
          <p className="text-sm text-ink-muted">{TAGLINES[plan.code]}</p>
        )}
      </div>
      {amount != null && (
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            {/* Naira in Nigeria, about the same in dollars elsewhere. */}
            <span className="font-display text-[40px] font-extrabold tracking-[-0.02em]">
              <span className="cur-ngn">{price(amount, currency)}</span>
              <span className="cur-usd">{usdFromNaira(amount)}</span>
            </span>
            <span className="text-sm text-ink-muted">
              {periodLabel(plan.duration_days)}
            </span>
          </div>
          {Number(amount) > 0 && (
            <p className="cur-usd text-xs text-ink-muted">
              Approximate. You&apos;re charged {price(amount, currency)} and
              your bank converts it.
            </p>
          )}
        </div>
      )}
      {action}
      {(bullets.length > 0 || minuses.length > 0) && (
        <ul className="flex flex-col gap-3 border-t border-line-soft pt-2">
          {bullets.map((b) => (
            <li
              key={`y-${b}`}
              className="flex items-start gap-2.5 text-[15px] leading-[1.4] text-ink-mid"
            >
              <Check />
              {b}
            </li>
          ))}
          {minuses.map((b) => (
            <li
              key={`n-${b}`}
              className="flex items-start gap-2.5 text-[15px] leading-[1.4] text-ink-muted"
            >
              <Minus />
              {b}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function Pricing() {
  usePageMeta(
    "Pricing",
    "Start free, then upgrade to Business or Pro for premium templates, no ads and no branding footer. Prices in Nigerian naira, paid securely through Paystack.",
    "/pricing",
  );
  const { user } = useAuth();
  const [plans, setPlans] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [period, setPeriod] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    request("/plans/", { auth: false })
      .then((res) => {
        if (!live) return;
        const list = Array.isArray(res) ? res : res?.results || [];
        setPlans(
          [...list].sort((a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0)),
        );
        setLoadError(null);
      })
      .catch((e) => live && setLoadError(e));
    return () => {
      live = false;
    };
  }, [attempt]);

  // Plans are paid through Paystack, which charges in naira.
  const currency = PAY_CURRENCY;
  const currentCode = user ? planCodeOf(user) : "";

  // Billing-period toggle only when the API really offers more than one period.
  const periods = useMemo(() => {
    const paid = (plans || []).filter((p) => Number(p.price_usd) > 0 || Number(p.price_ngn) > 0);
    return [...new Set(paid.map((p) => Number(p.duration_days) || 0))].sort(
      (a, b) => a - b,
    );
  }, [plans]);
  const activePeriod = periods.includes(period) ? period : periods[0];
  const visible = (plans || []).filter((p) => {
    if (periods.length < 2) return true;
    const free = !(Number(p.price_usd) > 0 || Number(p.price_ngn) > 0);
    return free || Number(p.duration_days) === activePeriod;
  });

  const isCurrent = (p) =>
    !!user &&
    (currentCode === String(p.code).toLowerCase() ||
      currentCode === String(p.name).toLowerCase());
  const currentRank = (plans || []).find(isCurrent)?.rank;

  // Back from the payment page via the back-forward cache: re-enable buttons.
  useEffect(() => {
    const onShow = (e) => {
      if (e.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const checkout = async (plan) => {
    setBusy(plan.code);
    setError(null);
    try {
      const res = await request("/billing/checkout/", {
        method: "POST",
        body: { plan: plan.code, currency },
      });
      const url = checkoutUrl(res);
      if (!url) {
        setError(
          new Error(
            "We could not start the payment. Please try again in a moment.",
          ),
        );
        setBusy(null);
        return;
      }
      window.location.assign(url);
    } catch (e) {
      setError(e);
      setBusy(null);
    }
  };

  const actionFor = (plan) => {
    const cls = "btn h-12 w-full rounded-xl";
    const free = !(Number(plan.price_usd) > 0 || Number(plan.price_ngn) > 0);
    const style =
      plan.code === "business" ? "btn-p" : free ? "" : "btn-navy";
    if (isCurrent(plan))
      return (
        <button type="button" className={cls} disabled>
          Current plan
        </button>
      );
    // No downgrade endpoint exists: lower plans are already covered.
    if (
      user &&
      currentRank != null &&
      Number(plan.rank) < Number(currentRank)
    )
      return (
        <button type="button" className={cls} disabled>
          Included in your plan
        </button>
      );
    if (free)
      return (
        <Link to={user ? "/app" : "/create"} className={cls}>
          Start free
        </Link>
      );
    if (!user)
      return (
        <Link to="/register" className={`${cls} ${style}`}>
          Get {plan.name}
        </Link>
      );
    return (
      <button
        type="button"
        className={`${cls} ${style}`}
        disabled={!!busy}
        onClick={() => checkout(plan)}
      >
        {busy === plan.code ? "Opening checkout…" : `Get ${plan.name}`}
      </button>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-app">
      <PublicHeader />

      <section className="mx-auto flex w-full max-w-[1180px] flex-col items-center gap-5 px-4 pb-10 pt-12 text-center sm:px-8 sm:pt-[72px]">
        <h1 className="font-display text-[34px] font-extrabold leading-[1.1] tracking-[-0.02em] sm:text-5xl">
          Simple pricing for every business
        </h1>
        <p className="max-w-[560px] text-lg leading-[1.55] text-ink-muted">
          Start free. Upgrade when you need premium templates, no footer and
          more invoices.
        </p>
        {periods.length > 1 && (
          <div
            className="flex flex-wrap justify-center gap-1 rounded-full border border-[#D0D5DD] bg-surface p-1 dark:border-line"
            role="group"
            aria-label="Billing period"
          >
            {periods.map((d) => (
              <button
                key={d}
                type="button"
                className={`seg ${d === activePeriod ? "on" : ""}`}
                aria-pressed={d === activePeriod}
                onClick={() => setPeriod(d)}
              >
                {periodName(d)}
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto flex w-full max-w-[1180px] flex-col gap-6 px-4 pb-16 sm:px-8">
        {error && (
          <ErrorNote error={error}>
            {error.code === "email_not_verified" ? (
              "Please verify your email address before upgrading. Check your inbox for the verification link."
            ) : error.code === "not_authenticated" ? (
              <>
                Your session has ended.{" "}
                <Link to="/login" className="font-semibold underline">
                  Sign in again
                </Link>{" "}
                to upgrade.
              </>
            ) : null}
          </ErrorNote>
        )}

        {loadError ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
            <ErrorNote error={loadError} />
            <button
              type="button"
              className="btn"
              onClick={() => {
                setLoadError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : !plans ? (
          <Loading label="Loading plans…" />
        ) : visible.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-muted">
            No plans are available right now. Please check back soon.
          </p>
        ) : (
          <div className="grid items-stretch gap-6 pt-2 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((p, i) => (
              <PlanCard
                key={`${p.code}-${p.duration_days}`}
                plan={p}
                currency={currency}
                isCurrent={isCurrent(p)}
                action={actionFor(p)}
                d={i * 120}
              />
            ))}
          </div>
        )}

        {plans && plans.length > 0 && (
          <p className="text-center text-sm text-ink-muted">
            <span className="cur-ngn">
              Prices in Nigerian naira. Payments are handled securely by
              Paystack.
            </span>
            <span className="cur-usd">
              Dollar prices are approximate. Plans are charged in Nigerian
              naira through Paystack, and your bank converts the amount.
            </span>
          </p>
        )}
      </section>

      <section className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-[72px] sm:px-8">
        <h2 className="text-center font-display text-[28px] font-extrabold tracking-[-0.02em]">
          Questions
        </h2>
        {FAQ.map(([q, a]) => (
          <div
            key={q}
            className="rounded-[14px] border border-line bg-surface px-6 py-5"
          >
            <h3 className="mb-1.5 text-base font-bold">{q}</h3>
            <p className="text-[15px] leading-[1.55] text-ink-muted">{a}</p>
          </div>
        ))}
      </section>

      <PublicFooter />
    </div>
  );
}
