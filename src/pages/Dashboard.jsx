import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { money, planCodeOf } from "../lib.js";
import AdSlot from "../components/AdSlot.jsx";
import { IconPlus } from "../components/icons.jsx";
import {
  EmptyState,
  ErrorNote,
  Loading,
  PageHeader,
  StatusChip,
} from "../components/ui.jsx";

const PERIODS = [
  ["all", "All time"],
  ["this_month", "This month"],
  ["last_30_days", "Last 30 days"],
  ["this_year", "This year"],
];

const CARDS = [
  { key: "total", label: "Total invoices", suffix: "billed" },
  { key: "paid", label: "Paid", suffix: "received", chip: "paid" },
  { key: "pending", label: "Pending", suffix: "waiting", chip: "pending" },
  { key: "overdue", label: "Overdue", suffix: "late", chip: "overdue" },
];

const isObj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
const first = (...vals) => vals.find((v) => v !== undefined && v !== null);
const num = (v) => {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Split one untyped value into { count, amount }.
 * - object: read its count / amount fields
 * - number: an integer is a count, anything else an amount
 * - string: always an amount (DRF sends counts as JSON numbers and
 *   decimals as strings, including "0" for an empty Sum)
 */
function classify(v) {
  if (isObj(v)) {
    return {
      count: first(v.count, v.number, v.total_count, v.invoices),
      amount: first(v.amount, v.total_amount, v.sum, v.value, v.total),
    };
  }
  if (typeof v === "number") {
    return Number.isInteger(v) ? { count: v } : { amount: v };
  }
  if (typeof v === "string" && v.trim() !== "") return { amount: v };
  return {};
}

/**
 * The summary endpoint is untyped, so accept a few plausible shapes and
 * return { currency, stats: { total|paid|pending|overdue: { count, amount } } }.
 * Missing values stay undefined and render as "—".
 */
function normaliseSummary(data) {
  if (!isObj(data)) return { currency: undefined, stats: {} };
  const root = isObj(data.invoices)
    ? data.invoices
    : isObj(data.summary)
      ? data.summary
      : isObj(data.stats)
        ? data.stats
        : data;
  const counts = first(data.counts, data.count, root.counts, root.count);
  const amounts = first(
    data.amounts,
    data.totals,
    data.amount,
    root.amounts,
    root.totals,
    root.amount,
  );

  const stats = {};
  for (const { key } of CARDS) {
    // Read the direct key and the "*_invoices" variant separately, so a flat
    // shape like {paid: "26905.00", paid_invoices: 31} yields both values.
    const direct = classify(root[key]);
    const alt = classify(
      first(
        root[`${key}_invoices`],
        key === "total" ? root.invoices_total : undefined,
      ),
    );
    const count = first(
      direct.count,
      alt.count,
      root[`${key}_count`],
      isObj(counts) ? counts[key] : undefined,
      key === "total" ? first(root.count, root.invoice_count) : undefined,
    );
    const amount = first(
      direct.amount,
      alt.amount,
      root[`${key}_amount`],
      root[`${key}_total`],
      isObj(amounts) ? amounts[key] : undefined,
      key === "total"
        ? first(root.total_billed, root.billed, root.total_amount, root.amount_billed)
        : undefined,
    );
    stats[key] = { count: num(count), amount };
  }

  const currency = first(
    data.currency,
    data.currency_code,
    root.currency,
    root.currency_code,
  );
  return { currency: typeof currency === "string" ? currency : undefined, stats };
}

/** Recent may be a bare list or wrapped in {invoices|results|recent|items}. */
function normaliseRecent(data) {
  if (Array.isArray(data)) return data;
  if (!isObj(data)) return [];
  const list = first(
    data.invoices,
    data.recent_invoices,
    data.results,
    data.recent,
    data.items,
  );
  if (Array.isArray(list)) return list;
  if (isObj(list) && Array.isArray(list.results)) return list.results;
  return [];
}

const fmtMoney = (value, currency) => {
  const n = num(value);
  if (n === undefined) return null;
  if (currency) {
    try {
      return money(n, currency);
    } catch {
      /* unknown currency code: fall through to a plain number */
    }
  }
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

/** Amount may also come back per currency, e.g. {"USD": "10.00", "NGN": "500.00"}. */
const fmtAmount = (amount, currency) => {
  if (isObj(amount)) {
    const parts = Object.entries(amount)
      .map(([code, v]) =>
        isObj(v)
          ? fmtMoney(first(v.amount, v.total), first(v.currency, code))
          : fmtMoney(v, code),
      )
      .filter(Boolean);
    return parts.length ? parts.join(" + ") : null;
  }
  return fmtMoney(amount, currency);
};

const fmtDate = (s) => {
  if (!s) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

function StatCard({ label, chip, count, amount, suffix, loading }) {
  return (
    <div className="panel flex flex-col gap-2.5 max-sm:!p-4">
      {chip ? (
        <div className="flex items-center justify-between gap-2">
          <span className="cap">{label}</span>
          <span className="max-sm:hidden">
            <StatusChip status={chip} />
          </span>
        </div>
      ) : (
        <span className="cap">{label}</span>
      )}
      <span className="font-display text-[28px] font-extrabold leading-tight tracking-tight sm:text-[34px]">
        {loading ? "…" : count === undefined ? "—" : count.toLocaleString("en-US")}
      </span>
      <span className="text-[13px] text-ink-muted">
        {loading ? " " : amount ? `${amount} ${suffix}` : "—"}
      </span>
    </div>
  );
}

export default function Dashboard() {
  const { user, business } = useAuth();
  const navigate = useNavigate();
  const [period, setPeriod] = useState("all");
  const [summary, setSummary] = useState({ period: null });
  const [recent, setRecent] = useState(null);

  useEffect(() => {
    let live = true;
    request("/dashboard/summary/", { query: { period } })
      .then((data) => live && setSummary({ period, data, error: null }))
      .catch((error) => live && setSummary({ period, data: null, error }));
    return () => {
      live = false;
    };
  }, [period]);

  useEffect(() => {
    let live = true;
    request("/dashboard/recent/", { query: { limit: 5 } })
      .then((data) => live && setRecent({ rows: normaliseRecent(data), error: null }))
      .catch((error) => live && setRecent({ rows: [], error }));
    return () => {
      live = false;
    };
  }, []);

  const summaryLoading = summary.period !== period;
  const { currency: sumCurrency, stats } = normaliseSummary(
    summaryLoading ? null : summary.data,
  );
  const currency = sumCurrency || business?.default_currency;

  const firstName = String(user?.full_name || "").trim().split(/\s+/)[0];
  const subtitle = firstName
    ? `Welcome back, ${firstName}. Here is where your invoices stand.`
    : "Here is where your invoices stand.";

  const rows = recent?.rows || [];

  return (
    <>
      <PageHeader title="Dashboard" subtitle={subtitle}>
        <Link to="/app/receipts/new" className="btn">
          New receipt
        </Link>
        <Link to="/app/invoices/new" className="btn btn-p">
          <IconPlus size={18} />
          Create invoice
        </Link>
      </PageHeader>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Overview</h2>
          <label className="flex items-center gap-2 text-sm font-semibold text-ink-mid">
            Period
            <select
              className="in !h-10 !w-auto pr-8 text-sm"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {PERIODS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!summaryLoading && summary.error && (
          <ErrorNote error={summary.error} />
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {CARDS.map((c) => (
            <StatCard
              key={c.key}
              label={c.label}
              chip={c.chip}
              suffix={c.suffix}
              loading={summaryLoading}
              count={num(stats[c.key]?.count)}
              amount={fmtAmount(stats[c.key]?.amount, currency)}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_560px] flex-col gap-1 max-sm:!px-4 max-sm:!py-4">
          <div className="flex items-center justify-between gap-3 pb-2">
            <h2 className="text-lg font-bold">Recent invoices</h2>
            <Link
              to="/app/invoices"
              className="text-sm font-semibold text-sky-deep hover:underline"
            >
              View all
            </Link>
          </div>

          {!recent ? (
            <Loading label="Loading recent invoices…" />
          ) : recent.error ? (
            <ErrorNote error={recent.error} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No invoices yet"
              action={
                <Link to="/app/invoices/new" className="btn btn-p">
                  <IconPlus size={18} />
                  Create invoice
                </Link>
              }
            >
              Create your first invoice and it will show up here.
            </EmptyState>
          ) : (
            <>
            {/* Phones: simple rows, as in the mobile design. */}
            <ul className="flex flex-col md:hidden">
              {rows.map((inv, i) => {
                const id = inv?.id;
                const customer = first(
                  inv?.customer_name,
                  inv?.customer_snapshot?.name,
                  typeof inv?.customer === "object" ? inv?.customer?.name : undefined,
                );
                const amount = fmtMoney(
                  first(inv?.total, inv?.amount),
                  first(inv?.currency, currency),
                );
                const body = (
                  <>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-semibold">
                        {customer || inv?.number || "Invoice"}
                      </span>
                      <span className="text-[13px] text-ink-muted">
                        {inv?.number || "—"}
                        {inv?.due_date ? `, due ${fmtDate(inv.due_date)}` : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[15px] font-semibold">
                        {amount || "—"}
                      </span>
                      <StatusChip status={inv?.status} />
                    </span>
                  </>
                );
                const cls = `flex items-center justify-between gap-2.5 py-3 ${
                  i < rows.length - 1 ? "border-b border-line-soft" : ""
                }`;
                return (
                  <li key={id ?? i}>
                    {id ? (
                      <Link to={`/app/invoices/${id}`} className={cls}>
                        {body}
                      </Link>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="-mx-6 hidden overflow-x-auto px-6 md:block">
              <table className="w-full min-w-[620px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line-soft text-left">
                    <th scope="col" className="cap py-2.5 pr-3">Invoice</th>
                    <th scope="col" className="cap py-2.5 pr-3">Customer</th>
                    <th scope="col" className="cap w-[132px] py-2.5 pr-3">Due</th>
                    <th scope="col" className="cap w-[132px] py-2.5 pr-3 text-right">
                      Amount
                    </th>
                    <th scope="col" className="cap w-[110px] py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((inv, i) => {
                    const id = inv?.id;
                    const customer = first(
                      inv?.customer_name,
                      inv?.customer_snapshot?.name,
                      typeof inv?.customer === "object" ? inv?.customer?.name : undefined,
                    );
                    const amount = fmtMoney(
                      first(inv?.total, inv?.amount),
                      first(inv?.currency, currency),
                    );
                    return (
                      <tr
                        key={id ?? i}
                        className={`${i < rows.length - 1 ? "border-b border-line-soft" : ""} ${id ? "cursor-pointer hover:bg-app" : ""}`}
                        onClick={id ? () => navigate(`/app/invoices/${id}`) : undefined}
                      >
                        <td className="py-3.5 pr-3 font-semibold">
                          {id ? (
                            <Link
                              to={`/app/invoices/${id}`}
                              className="hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {inv?.number || "Invoice"}
                            </Link>
                          ) : (
                            inv?.number || "—"
                          )}
                        </td>
                        <td className="max-w-[240px] truncate py-3.5 pr-3">
                          {customer || "—"}
                        </td>
                        <td className="py-3.5 pr-3 text-ink-muted">
                          {fmtDate(inv?.due_date)}
                        </td>
                        <td className="py-3.5 pr-3 text-right font-semibold">
                          {amount || "—"}
                        </td>
                        <td className="py-3.5">
                          <StatusChip status={inv?.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </section>

        <section className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          <div className="panel flex flex-col gap-3.5">
            <h2 className="text-lg font-bold">Quick actions</h2>
            <Link to="/app/invoices/new" className="btn btn-p w-full">
              Create invoice
            </Link>
            <Link to="/app/receipts/new" className="btn w-full">
              Create receipt
            </Link>
            <Link to="/app/customers" className="btn w-full">
              Add customer
            </Link>
          </div>

          {planCodeOf(user) !== "pro" && (
            <div className="panel flex flex-col gap-3 border-sky-line bg-sky-tint">
              <h2 className="text-lg font-bold text-navy-ink">Get paid faster</h2>
              <p className="text-sm leading-normal text-ink-muted">
                Premium templates and higher monthly limits help you look professional and get paid on time.
              </p>
              <Link
                to="/pricing"
                className="self-start text-sm font-semibold text-sky-deep hover:underline"
              >
                See plans
              </Link>
            </div>
          )}

          <AdSlot placement="dashboard-sidebar" fallback={false} />
        </section>
      </div>
    </>
  );
}
