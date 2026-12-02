import { useState } from "react";
import { ErrorNote, Loading } from "../../components/ui.jsx";
import { AdminTitle, PlanChip, StatCard, StateChip } from "../ui.jsx";
import { useAdmin, usePlans } from "../hooks.jsx";
import {
  DJANGO,
  SUBSCRIPTIONS,
  SUBSCRIPTION_STATS,
  downloadCsv,
  fmtDay,
  fmtMoney,
} from "../data.js";

const FILTERS = [
  ["", "All"],
  ["active", "Active"],
  ["past_due", "Past due"],
  ["cancelled", "Cancelled"],
];
const n = (v) => (v == null ? "—" : Number(v).toLocaleString("en-US"));

export default function Subscriptions() {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const plans = usePlans(); // real prices from GET /plans/
  const stats = useAdmin("/stats/", { range: "30d" });
  const list = useAdmin("/subscriptions/", { status: filter, page: page > 1 ? page : undefined });
  const live = list.live;

  const price = (s) => {
    const p = s.price_ngn ?? plans[s.plan]?.price_ngn;
    return p != null ? `${fmtMoney(p, "NGN")}/mo` : "—";
  };

  // Monthly recurring = paid users per plan x that plan's monthly naira price
  // (plans are paid in naira through Paystack).
  const byPlan = stats.data?.plans?.users_by_plan || {};
  const mrr = ["business", "pro"].reduce(
    (sum, code) => sum + (byPlan[code] || 0) * Number(plans[code]?.price_ngn || 0),
    0,
  );
  const cards = stats.live
    ? [
        { label: "Active subscriptions", value: n(stats.data.plans?.paid_subscribers) },
        { label: "Monthly recurring (NGN)", value: fmtMoney(mrr, "NGN") },
        { label: "Cancelled this month", value: n(stats.data.plans?.cancelled_this_month) },
        {
          label: "Failed payments, 30 days",
          value: n(stats.data.revenue?.failed_payments_in_range),
          danger: (stats.data.revenue?.failed_payments_in_range || 0) > 0,
        },
      ]
    : SUBSCRIPTION_STATS;

  const rows = live
    ? list.data.results || []
    : SUBSCRIPTIONS.filter((s) => !filter || s.status === filter);

  return (
    <>
      <AdminTitle title="Subscriptions" sample={!live}>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "harqtech-subscriptions.csv",
              ["Customer", "Email", "Plan", "Price (NGN/month)", "Renews", "Status"],
              rows.map((s) => [s.name, s.email || "", s.plan, s.price_ngn ?? plans[s.plan]?.price_ngn ?? "", s.renews || "", s.status]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <ErrorNote error={list.error || stats.error} />

      <div className="grid grid-cols-4 gap-4">
        {cards.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <section className="panel flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {FILTERS.map(([k, name]) => (
            <button
              key={name}
              type="button"
              aria-pressed={filter === k}
              className={
                filter === k
                  ? "seg on border border-navy !px-4"
                  : "seg border border-[#98A2B3] !bg-white !px-4"
              }
              onClick={() => {
                setFilter(k);
                setPage(1);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {list.loading && !list.data ? (
          <Loading label="Loading subscriptions…" />
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col />
              <col className="w-[120px]" />
              <col className="w-[130px]" />
              <col className="w-[150px]" />
              <col className="w-[130px]" />
            </colgroup>
            <thead>
              <tr className="cap border-b border-[#EEF0F4]">
                <th className="py-2.5 font-semibold">Customer</th>
                <th className="py-2.5 font-semibold">Plan</th>
                <th className="py-2.5 font-semibold">Price</th>
                <th className="py-2.5 font-semibold">Renews</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => (
                <tr key={s.id} className={i < rows.length - 1 ? "border-b border-[#EEF0F4]" : ""}>
                  <td className="py-3">
                    <span className="block truncate font-semibold">{s.name || s.email || "—"}</span>
                    {live && s.email && s.name && (
                      <span className="block truncate text-xs text-ink-muted">{s.email}</span>
                    )}
                  </td>
                  <td className="py-3"><PlanChip plan={s.plan} /></td>
                  <td className="py-3 tabular-nums">{price(s)}</td>
                  <td className="py-3 text-ink-muted">{live ? fmtDay(s.renews) : s.renews}</td>
                  <td className="py-3"><StateChip state={s.status} /></td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-ink-muted">
                    No subscriptions{filter ? " with this status" : " yet"}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <span>
            Prices come from your live plans. Manage subscriptions in{" "}
            <a href={DJANGO.subscriptions} target="_blank" rel="noreferrer" className="font-semibold text-sky-deep underline">
              Django admin, Subscriptions
            </a>
            .
          </span>
          {live && (list.data.next || list.data.previous) && (
            <span className="flex gap-2">
              <button type="button" className="btn h-9 text-sm" disabled={!list.data.previous} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <button type="button" className="btn h-9 text-sm" disabled={!list.data.next} onClick={() => setPage((p) => p + 1)}>
                Next
              </button>
            </span>
          )}
        </div>
      </section>
    </>
  );
}
