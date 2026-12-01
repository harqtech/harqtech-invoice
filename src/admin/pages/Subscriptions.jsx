import { useState } from "react";
import { AdminTitle, PlanChip, StatCard, StateChip } from "../ui.jsx";
import { usePlans } from "../hooks.jsx";
import { DJANGO, SUBSCRIPTIONS, SUBSCRIPTION_STATS, downloadCsv, usd } from "../data.js";

const FILTERS = [
  ["", "All"],
  ["active", "Active"],
  ["past_due", "Past due"],
  ["cancelled", "Cancelled"],
];

export default function Subscriptions() {
  const [filter, setFilter] = useState("");
  const plans = usePlans(); // real prices from GET /plans/
  const price = (plan) => {
    const p = plans[plan]?.price_usd;
    return p != null ? `${usd(p)}/mo` : "—";
  };
  const rows = SUBSCRIPTIONS.filter((s) => !filter || s.status === filter);

  return (
    <>
      <AdminTitle title="Subscriptions" sample>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "harqtech-subscriptions.csv",
              ["Customer", "Plan", "Price (USD/month)", "Renews", "Status"],
              rows.map((s) => [s.name, s.plan, plans[s.plan]?.price_usd ?? "", s.renews, s.status]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>

      <div className="grid grid-cols-4 gap-4">
        {SUBSCRIPTION_STATS.map((s) => (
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
              onClick={() => setFilter(k)}
            >
              {name}
            </button>
          ))}
        </div>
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
                <td className="truncate py-3 font-semibold">{s.name}</td>
                <td className="py-3"><PlanChip plan={s.plan} /></td>
                <td className="py-3 tabular-nums">{price(s.plan)}</td>
                <td className="py-3 text-ink-muted">{s.renews}</td>
                <td className="py-3"><StateChip state={s.status} /></td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-ink-muted">
                  No subscriptions with this status.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="text-xs text-ink-muted">
          Prices come from your live plans. Real subscriptions are in{" "}
          <a href={DJANGO.subscriptions} target="_blank" rel="noreferrer" className="font-semibold text-sky-deep underline">
            Django admin, Subscriptions
          </a>
          .
        </p>
      </section>
    </>
  );
}
