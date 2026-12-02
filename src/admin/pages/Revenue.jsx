import { useState } from "react";
import { ErrorNote, Loading } from "../../components/ui.jsx";
import { AdminTitle, BarRow, StatCard, StateChip } from "../ui.jsx";
import { useAdmin, usePlans } from "../hooks.jsx";
import {
  DJANGO,
  PAYMENTS,
  RANGE_LABEL,
  REVENUE_BY_SOURCE,
  REVENUE_STATS,
  downloadCsv,
  fmtAgo,
  fmtMoney,
  usd,
} from "../data.js";

const SOURCE_COLORS = ["#1F1A6B", "#2EAADC", "#98A2B3"];
const PURPOSE = { subscription: "Subscriptions", template_purchase: "Template purchases" };
const STATUS = { success: "paid", failed: "failed", pending: "pending" };

export default function Revenue() {
  const [range, setRange] = useState("30d");
  const plans = usePlans(); // real prices from GET /plans/
  const stats = useAdmin("/stats/", { range });
  const tx = useAdmin("/transactions/", {});
  const live = stats.live;
  const rev = stats.data?.revenue;
  const cur = rev?.currency || "NGN"; // plans are paid in naira (Paystack)
  const paid = stats.data?.plans?.paid_subscribers || 0;

  const cards = live
    ? [
        { label: `Revenue, ${RANGE_LABEL[range]}`, value: fmtMoney(rev?.in_range ?? 0, cur) },
        {
          label: "Failed payments",
          value: String(rev?.failed_payments_in_range ?? 0),
          danger: (rev?.failed_payments_in_range || 0) > 0,
        },
        {
          label: "Average per paying user",
          value: paid ? fmtMoney((rev?.in_range ?? 0) / paid, cur) : "—",
        },
      ]
    : REVENUE_STATS;

  const sources = live
    ? Object.entries(rev?.by_purpose || {}).map(([k, v]) => [PURPOSE[k] || k, v])
    : REVENUE_BY_SOURCE;
  const sourceTotal = sources.reduce((s, [, v]) => s + v, 0) || 1;
  const money = (v) => (live ? fmtMoney(v, cur) : usd(v));

  const payments = tx.live
    ? (tx.data.results || []).map((p) => ({
        id: p.id,
        name: p.name || p.email || "—",
        type:
          p.purpose === "subscription"
            ? `${p.plan_name || p.plan || ""} subscription`.trim()
            : p.purpose === "template_purchase"
              ? "Template purchase"
              : p.purpose || "Payment",
        amount: fmtMoney(p.amount, p.currency || cur),
        status: STATUS[p.status] || p.status,
        date: p.date,
      }))
    : PAYMENTS.map((p) => {
        const a = p.plan ? plans[p.plan]?.price_usd : p.amount;
        return { ...p, amount: a != null ? usd(a) : "—" };
      });

  return (
    <>
      <AdminTitle title="Revenue" sample={!live}>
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
              "harqtech-payments.csv",
              ["Customer", "Type", "Amount", "Status", "Date"],
              payments.map((p) => [p.name, p.type, p.amount, p.status, p.date || ""]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <ErrorNote error={stats.error || tx.error} />

      {stats.loading ? (
        <Loading label="Loading revenue…" />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            {cards.map((s) => (
              <StatCard key={s.label} {...s} />
            ))}
          </div>
          {live && rev?.other_currencies_in_range?.length > 0 && (
            <p className="text-xs text-ink-muted">
              Amounts above are in {cur}. Also received:{" "}
              {rev.other_currencies_in_range.map((o) => fmtMoney(o.amount, o.currency)).join(", ")}.
            </p>
          )}

          <div className="flex flex-wrap items-start gap-5">
            <section className="panel flex min-w-0 flex-[1_1_340px] flex-col gap-4">
              <h2 className="text-lg font-bold">Revenue by source</h2>
              {sources.length === 0 ? (
                <p className="py-4 text-sm text-ink-muted">No payments in this period.</p>
              ) : (
                sources.map(([name, v], i) => (
                  <BarRow
                    key={name}
                    label={name}
                    value={money(v)}
                    pct={(v / sourceTotal) * 100}
                    color={SOURCE_COLORS[i % SOURCE_COLORS.length]}
                  />
                ))
              )}
            </section>

            <section className="panel flex min-w-0 flex-[2_1_520px] flex-col">
              <div className="flex items-center justify-between pb-2">
                <h2 className="text-lg font-bold">Recent payments</h2>
                <a href={DJANGO.transactions} target="_blank" rel="noreferrer" className="text-sm font-semibold text-sky-deep hover:underline">
                  All transactions ↗
                </a>
              </div>
              {payments.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-muted">No payments yet.</p>
              ) : (
                <table className="w-full table-fixed border-collapse text-left text-sm">
                  <colgroup>
                    <col className="w-[28%]" />
                    <col />
                    <col className="w-[130px]" />
                    <col className="w-[110px]" />
                  </colgroup>
                  <thead>
                    <tr className="cap border-b border-[#EEF0F4]">
                      <th className="py-2.5 font-semibold">Customer</th>
                      <th className="py-2.5 font-semibold">Type</th>
                      <th className="py-2.5 pr-4 text-right font-semibold">Amount</th>
                      <th className="py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p, i) => (
                      <tr key={p.id} className={i < payments.length - 1 ? "border-b border-[#EEF0F4]" : ""}>
                        <td className="py-3">
                          <span className="block truncate font-semibold">{p.name}</span>
                          {p.date && <span className="block text-xs text-ink-muted">{fmtAgo(p.date)}</span>}
                        </td>
                        <td className="truncate py-3 text-ink-muted">{p.type}</td>
                        <td className="py-3 pr-4 text-right font-semibold tabular-nums">{p.amount}</td>
                        <td className="py-3"><StateChip state={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
