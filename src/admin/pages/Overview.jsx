import { Link } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, BarRow, KeyValues, PlanChip, StatCard } from "../ui.jsx";
import { useAdmin } from "../hooks.jsx";
import { countOf, fmtDay, fmtMoney, fmtNum, human, numberEntries, pick } from "../data.js";

const PLAN_COLORS = { free: "#98A2B3", business: "#2EAADC", pro: "#1F1A6B" };
const TOTALS = [
  ["users", "Users"],
  ["businesses", "Businesses"],
  ["invoices", "Invoices"],
  ["receipts", "Receipts"],
];
const PLAN_KEYS = ["plans", "plan_counts", "users_by_plan", "by_plan", "plan_breakdown"];
const REVENUE_KEYS = ["revenue", "revenue_by_currency", "revenue_per_currency"];
const SIGNUP_KEYS = ["signups_30d", "signups_last_30_days", "signups", "recent_signups", "new_users_30d", "signups_by_day"];
const ATTENTION_KEYS = ["needs_attention", "attention", "items_needing_attention", "attention_items"];

/** Where each "needs attention" item leads, by words in its name. */
const ATTENTION_LINKS = [
  [/webhook/i, "/admin/webhooks?has_error=true"],
  [/expir/i, "/admin/subscriptions?expiring_in=7"],
  [/fail|transaction|payment/i, "/admin/payments?status=failed"],
  [/verif|unconfirmed/i, "/admin/users?is_email_verified=false"],
  [/inactive|deactivat|suspend/i, "/admin/users?is_active=false"],
];

const firstKey = (o, keys) => keys.find((k) => o?.[k] != null);

/** [[planCode, count]] from { free: 3 } or [{ plan|code, count|users }]. */
function readPlans(v) {
  if (Array.isArray(v))
    return v
      .map((x) => [String(pick(x, "code", "plan", "plan_code", "name") || "?").toLowerCase(), countOf(pick(x, "count", "users", "total")) ?? 0])
      .filter(([k]) => k !== "?");
  if (v && typeof v === "object")
    return Object.entries(v)
      .map(([k, x]) => [k.toLowerCase(), countOf(x)])
      .filter(([, x]) => x != null);
  return [];
}

/** [[currency, amount, count?]] from { NGN: "9000" }, { NGN: { total, count } } or [{ currency, total }]. */
function readRevenue(v) {
  if (Array.isArray(v))
    return v.map((x) => [
      String(pick(x, "currency", "code") || "NGN").toUpperCase(),
      Number(pick(x, "total", "amount", "sum", "revenue") ?? 0),
      countOf(pick(x, "count", "transactions", "payments")),
    ]);
  if (v && typeof v === "object") {
    const inner = pick(v, "by_currency", "per_currency", "currencies");
    if (inner) return readRevenue(inner);
    return Object.entries(v)
      .filter(([k]) => /^[a-z]{3}$/i.test(k))
      .map(([k, x]) => [
        k.toUpperCase(),
        Number(x && typeof x === "object" ? pick(x, "total", "amount", "sum") ?? 0 : x),
        x && typeof x === "object" ? countOf(pick(x, "count", "transactions")) : null,
      ]);
  }
  return [];
}

/** { total, days: [[date, n]], people: [user] } from a number, a daily list or a list of users. */
function readSignups(v) {
  if (v == null) return null;
  if (typeof v !== "object") return { total: countOf(v), days: [], people: [] };
  if (!Array.isArray(v)) {
    const inner = pick(v, "by_day", "daily", "days", "series");
    const r = inner ? readSignups(inner) : { days: [], people: [] };
    return { ...r, total: countOf(pick(v, "total", "count")) ?? r.total };
  }
  if (v.some((x) => x && typeof x === "object" && pick(x, "email", "full_name"))) {
    return { total: v.length, days: [], people: v };
  }
  const days = v
    .map((x) => [pick(x, "date", "day", "period"), countOf(pick(x, "count", "signups", "users", "total")) ?? 0])
    .filter(([d]) => d);
  return { total: days.reduce((s, [, n]) => s + n, 0), days, people: [] };
}

/** [[label, count, link]] from { failed_transactions: 2 } or [{ key|label, count }]. */
function readAttention(v) {
  const rows = Array.isArray(v)
    ? v.map((x) => [pick(x, "label", "title", "key", "code", "type") || "Item", countOf(pick(x, "count", "total", "value")) ?? 0, pick(x, "link", "url")])
    : Object.entries(v || {}).map(([k, x]) => [k, countOf(x) ?? (Array.isArray(x) ? x.length : 0), null]);
  return rows.map(([label, n, link]) => [
    human(label),
    n,
    link && String(link).startsWith("/admin") ? link : ATTENTION_LINKS.find(([re]) => re.test(label))?.[1] || null,
  ]);
}

/** Small daily bar chart (title on each bar for the exact number). */
function DailyBars({ days }) {
  const max = Math.max(1, ...days.map(([, n]) => n));
  return (
    <div>
      <div
        className="flex h-[120px] items-end gap-[3px]"
        role="img"
        aria-label={`Sign ups per day from ${fmtDay(days[0][0])} to ${fmtDay(days[days.length - 1][0])}`}
      >
        {days.map(([d, n]) => (
          <div
            key={d}
            title={`${fmtDay(d)}: ${n}`}
            className="min-h-[2px] flex-1 rounded-t-[3px] bg-sky-brand"
            style={{ height: `${(n / max) * 100}%` }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-ink-muted">
        <span>{fmtDay(days[0][0])}</span>
        <span>{fmtDay(days[days.length - 1][0])}</span>
      </div>
    </div>
  );
}

export default function Overview() {
  const { data: s, error, loading, missing } = useAdmin("/stats/");

  if (loading)
    return (
      <>
        <AdminTitle title="Admin overview" />
        <Loading label="Loading numbers…" />
      </>
    );
  if (!s)
    return (
      <>
        <AdminTitle title="Admin overview" />
        <AdminProblem missing={missing} error={error} />
      </>
    );

  const used = new Set(["errors"]);
  const take = (keys) => {
    const k = firstKey(s, keys);
    if (k) used.add(k);
    return k ? s[k] : undefined;
  };

  const cards = TOTALS.map(([key, label]) => {
    const k = firstKey(s, [key, `total_${key}`, `${key}_count`]);
    if (k) used.add(k);
    const v = k ? s[k] : undefined;
    return {
      label,
      value: fmtNum(countOf(v)),
      subs: numberEntries(v, ["total", "count"]).slice(0, 3),
    };
  });
  // Plan counts may sit inside the users block ({ users: { by_plan } }).
  const plans = readPlans(take(PLAN_KEYS) ?? pick(s, "users.by_plan", "users.plans"));
  const planTotal = plans.reduce((sum, [, n]) => sum + n, 0) || 1;
  const revenue = readRevenue(take(REVENUE_KEYS));
  const signups = readSignups(take(SIGNUP_KEYS) ?? pick(s, "users.signups_30d", "users.new_30d"));
  const attention = readAttention(take(ATTENTION_KEYS));
  const rest = Object.fromEntries(Object.entries(s).filter(([k]) => !used.has(k)));
  const errors = Array.isArray(s.errors) ? s.errors : s.errors ? [String(s.errors)] : [];

  return (
    <>
      <AdminTitle title="Admin overview" subtitle="Live numbers from the server." />
      {errors.length > 0 && (
        <p className="rounded-xl bg-app px-4 py-2.5 text-xs text-ink-muted">
          Some numbers could not be worked out: {errors.join("; ")}
        </p>
      )}

      <div className="grid grid-cols-4 gap-4">
        {cards.map((c) => (
          <StatCard key={c.label} label={c.label} value={c.value}>
            {c.subs.length > 0 && (
              <span className="flex flex-col text-[13px] text-ink-muted">
                {c.subs.map(([k, n]) => (
                  <span key={k}>
                    {human(k)}: <b className="font-semibold text-ink">{fmtNum(n)}</b>
                  </span>
                ))}
              </span>
            )}
          </StatCard>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-5">
        <section className="panel flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Revenue</h2>
            <Link to="/admin/payments" className="text-sm font-semibold text-sky-deep hover:underline">
              Payments
            </Link>
          </div>
          {revenue.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">No payments yet.</p>
          ) : (
            revenue.map(([cur, amount, count]) => (
              <div key={cur} className="flex items-baseline justify-between gap-3 border-b border-[#EEF0F4] pb-2.5 last:border-0">
                <span className="text-sm font-semibold text-ink-muted">{cur}</span>
                <span className="flex flex-col items-end">
                  <span className="font-display text-2xl font-extrabold tabular-nums">{fmtMoney(amount, cur)}</span>
                  {count != null && <span className="text-xs text-ink-muted">{fmtNum(count)} payments</span>}
                </span>
              </div>
            ))
          )}
        </section>

        <section className="panel flex min-w-0 flex-col gap-4">
          <h2 className="text-lg font-bold">Users by plan</h2>
          {plans.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">No plan numbers.</p>
          ) : (
            plans.map(([code, n]) => (
              <BarRow
                key={code}
                label={<PlanChip plan={code} small />}
                value={fmtNum(n)}
                pct={(n / planTotal) * 100}
                color={PLAN_COLORS[code] || "#2EAADC"}
              />
            ))
          )}
        </section>

        <section className="panel flex min-w-0 flex-col">
          <h2 className="pb-2 text-lg font-bold">Needs attention</h2>
          {attention.length === 0 ? (
            <p className="py-4 text-sm text-ink-muted">Nothing needs attention.</p>
          ) : (
            attention.map(([label, n, to], i) => {
              const cls = `flex items-center justify-between gap-3 py-2.5 text-sm ${
                i < attention.length - 1 ? "border-b border-[#EEF0F4]" : ""
              }`;
              const chip = <span className={`chip ${n ? "chip-over" : "chip-draft"}`}>{fmtNum(n)}</span>;
              return to ? (
                <Link key={label} to={to} className={`${cls} hover:text-sky-deep`}>
                  {label}
                  {chip}
                </Link>
              ) : (
                <div key={label} className={cls}>
                  {label}
                  {chip}
                </div>
              );
            })
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        {signups && (
          <section className="panel flex min-w-0 flex-[2_1_520px] flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Sign ups, last 30 days</h2>
              <span className="font-display text-2xl font-extrabold tabular-nums">{fmtNum(signups.total)}</span>
            </div>
            {signups.days.length > 1 && <DailyBars days={signups.days} />}
            {signups.people.length > 0 && (
              <ul className="flex flex-col">
                {signups.people.slice(0, 8).map((u, i) => (
                  <li key={u.id ?? i} className="flex items-center justify-between gap-3 border-b border-[#EEF0F4] py-2 text-sm last:border-0">
                    <span className="min-w-0 truncate">
                      <b className="font-semibold">{pick(u, "full_name", "name") || u.email}</b>{" "}
                      <span className="text-ink-muted">{u.email}</span>
                    </span>
                    <span className="shrink-0 text-ink-muted">{fmtDay(pick(u, "date_joined", "created_at", "joined"))}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/admin/users" className="text-sm font-semibold text-sky-deep hover:underline">
              View all users
            </Link>
          </section>
        )}
        {Object.keys(rest).length > 0 && (
          <section className="panel flex min-w-0 flex-[1_1_320px] flex-col gap-3">
            <h2 className="text-lg font-bold">Other numbers</h2>
            <KeyValues obj={rest} />
          </section>
        )}
      </div>
    </>
  );
}
