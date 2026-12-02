import { useState } from "react";
import { Link } from "react-router-dom";
import { ErrorNote, Loading } from "../../components/ui.jsx";
import RevenueChart from "../RevenueChart.jsx";
import { AdminTitle, BarRow, PlanChip, StatCard } from "../ui.jsx";
import { useAdmin } from "../hooks.jsx";
import {
  NEEDS_ATTENTION,
  OVERVIEW_STATS,
  RANGE_LABEL,
  REVENUE_BY_MONTH,
  TEMPLATE_USAGE,
  USERS,
  USERS_BY_PLAN,
  downloadCsv,
  fmtAgo,
  fmtMoney,
  monthLabel,
} from "../data.js";

const PLAN_COLORS = { Free: "#98A2B3", Business: "#2EAADC", Pro: "#1F1A6B" };
const n = (v) => (v == null ? "—" : Number(v).toLocaleString("en-US"));

/** Turns GET /admin/stats/ into what this page draws. */
function fromStats(s, range) {
  const cur = s.revenue?.currency || "NGN"; // plans are paid in naira (Paystack)
  const inRange = s.revenue?.in_range ?? 0;
  const prev = s.revenue?.previous_range ?? 0;
  const change = prev > 0 ? ((inRange - prev) / prev) * 100 : null;
  const label = RANGE_LABEL[range];
  const byPlan = s.plans?.users_by_plan || {};
  return {
    currency: cur,
    stats: [
      {
        label: "Total users",
        value: n(s.users?.total),
        note: s.users?.new_in_range != null ? `+${n(s.users.new_in_range)} in the ${label}` : null,
        up: (s.users?.new_in_range ?? 0) > 0,
      },
      {
        label: "Paid subscribers",
        value: n(s.plans?.paid_subscribers),
        note: s.plans?.new_paid_in_range != null ? `+${n(s.plans.new_paid_in_range)} in the ${label}` : null,
        up: (s.plans?.new_paid_in_range ?? 0) > 0,
      },
      {
        label: `Revenue, ${label}`,
        value: s.revenue ? fmtMoney(inRange, cur) : "—",
        note:
          change == null
            ? "No earlier period to compare"
            : `${change >= 0 ? "+" : ""}${change.toFixed(1)}% vs the period before`,
        up: change != null && change >= 0,
      },
      {
        label: "Documents created",
        value: n(s.documents?.total),
        note: s.documents ? `${n(s.documents.in_range)} in the ${label}` : null,
      },
    ],
    byMonth: (s.revenue?.by_month || []).map((d) => ({ ...d, month: monthLabel(d.month) })),
    usersByPlan: [
      ["Free", byPlan.free ?? 0],
      ["Business", byPlan.business ?? 0],
      ["Pro", byPlan.pro ?? 0],
    ],
    attention: [
      {
        label: "Failed payments",
        count: s.revenue?.failed_payments_in_range ?? 0,
        tone: "over",
        to: "/admin/revenue",
      },
      {
        label: "Suspended accounts",
        count: s.users?.suspended ?? 0,
        tone: "pend",
        to: "/admin/users?plan=suspended",
      },
    ],
    signups: s.recent_signups || [],
    templates: (s.template_usage || []).map((t) => [t.name, t.pct, t.premium]),
    otherCurrencies: s.revenue?.other_currencies_in_range || [],
    errors: s.errors || [],
  };
}

const SAMPLE = {
  currency: "USD",
  stats: OVERVIEW_STATS,
  byMonth: REVENUE_BY_MONTH,
  usersByPlan: USERS_BY_PLAN,
  attention: NEEDS_ATTENTION,
  signups: [...USERS].sort((a, b) => b.joined.localeCompare(a.joined)).slice(0, 5),
  templates: TEMPLATE_USAGE,
  otherCurrencies: [],
  errors: [],
};

export default function Overview() {
  const [range, setRange] = useState("30d");
  const { data, error, loading, live, missing } = useAdmin("/stats/", { range });
  const v = live ? fromStats(data, range) : SAMPLE;
  const totalUsers = v.usersByPlan.reduce((sum, [, x]) => sum + x, 0) || 1;

  return (
    <>
      <AdminTitle title="Admin overview" sample={!live}>
        <select
          className="in !h-11 !w-auto pr-9 text-[15px] font-medium"
          aria-label="Date range"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="30d">Last 30 days</option>
          <option value="7d">Last 7 days</option>
          <option value="12m">Last 12 months</option>
        </select>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "harqtech-revenue-by-month.csv",
              ["Month", `Subscriptions (${v.currency})`, `Other (${v.currency})`],
              v.byMonth.map((d) => [d.month, d.subscriptions, d.other]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>

      {missing && (
        <p className="rounded-xl border border-[#FDE68A] bg-[#FFF8E1] px-4 py-3 text-sm text-[#7A4B00]">
          These are sample numbers. Your backend does not have the admin API yet.
          Add <code className="font-semibold">backend-addon/admin_api.py</code> to
          it (steps in <code className="font-semibold">backend-addon/README.md</code>)
          and this page shows your real data.
        </p>
      )}
      <ErrorNote error={error} />
      {v.errors.length > 0 && (
        <p className="rounded-xl bg-app px-4 py-2.5 text-xs text-ink-muted">
          Some numbers could not be worked out: {v.errors.join("; ")}
        </p>
      )}

      {loading ? (
        <Loading label="Loading numbers…" />
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            {v.stats.map((s) => (
              <StatCard key={s.label} {...s} />
            ))}
          </div>

          <div className="flex flex-wrap items-stretch gap-5">
            <section className="panel flex min-w-0 flex-[2_1_560px] flex-col gap-4">
              <h2 className="text-lg font-bold">Revenue by month</h2>
              <RevenueChart
                data={v.byMonth}
                currency={v.currency}
                otherLabel={live ? "Template purchases and other" : "Paid downloads and ads"}
              />
              {v.otherCurrencies.length > 0 && (
                <p className="text-xs text-ink-muted">
                  Also received in the {RANGE_LABEL[range]}:{" "}
                  {v.otherCurrencies.map((o) => fmtMoney(o.amount, o.currency)).join(", ")}.
                </p>
              )}
            </section>

            <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
              <div className="panel flex flex-col gap-4">
                <h2 className="text-lg font-bold">Users by plan</h2>
                {v.usersByPlan.map(([plan, x]) => (
                  <BarRow
                    key={plan}
                    label={plan}
                    value={x.toLocaleString("en-US")}
                    pct={(x / totalUsers) * 100}
                    color={PLAN_COLORS[plan]}
                  />
                ))}
              </div>
              <div className="panel flex flex-col">
                <h2 className="pb-2 text-lg font-bold">Needs attention</h2>
                {v.attention.map((a, i) => (
                  <Link
                    key={a.label}
                    to={a.to}
                    className={`flex items-center justify-between py-2.5 text-sm hover:text-sky-deep ${
                      i < v.attention.length - 1 ? "border-b border-[#EEF0F4]" : ""
                    }`}
                  >
                    {a.label}
                    <span className={`chip ${a.count ? `chip-${a.tone}` : "chip-draft"}`}>{a.count}</span>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <div className="flex flex-wrap items-start gap-5">
            <section className="panel flex min-w-0 flex-[2_1_560px] flex-col">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-lg font-bold">Recent sign ups</h2>
                <Link to="/admin/users" className="text-sm font-semibold text-sky-deep hover:underline">
                  View all users
                </Link>
              </div>
              {v.signups.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-muted">No sign ups yet.</p>
              ) : (
                <table className="w-full table-fixed border-collapse text-left text-sm">
                  <colgroup>
                    <col className="w-[28%]" />
                    <col />
                    <col className="w-[110px]" />
                    <col className="w-[110px]" />
                  </colgroup>
                  <thead>
                    <tr className="cap border-b border-[#EEF0F4]">
                      <th className="py-2.5 font-semibold">Name</th>
                      <th className="py-2.5 font-semibold">Email</th>
                      <th className="py-2.5 font-semibold">Plan</th>
                      <th className="py-2.5 font-semibold">Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.signups.map((u, i) => (
                      <tr key={u.id} className={i < v.signups.length - 1 ? "border-b border-[#EEF0F4]" : ""}>
                        <td className="truncate py-3 font-semibold">{u.name}</td>
                        <td className="truncate py-3 text-ink-muted">{u.email}</td>
                        <td className="py-3"><PlanChip plan={u.plan} /></td>
                        <td className="py-3 text-ink-muted">{fmtAgo(u.joined)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="panel flex min-w-0 flex-[1_1_300px] flex-col gap-4">
              <h2 className="text-lg font-bold">Template usage</h2>
              {v.templates.length === 0 ? (
                <p className="py-4 text-sm text-ink-muted">No documents made with a template yet.</p>
              ) : (
                v.templates.map(([name, pct, pro]) => (
                  <BarRow
                    key={name}
                    label={
                      <>
                        {name}
                        {pro && <PlanChip plan="pro" small />}
                      </>
                    }
                    value={`${pct}%`}
                    pct={pct}
                    color={pro ? "#1F1A6B" : "#2EAADC"}
                  />
                ))
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
