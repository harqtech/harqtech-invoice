import { useState } from "react";
import { AdminTitle, BarRow, StatCard, StateChip } from "../ui.jsx";
import { usePlans } from "../hooks.jsx";
import { DJANGO, PAYMENTS, REVENUE_BY_SOURCE, REVENUE_STATS, downloadCsv, usd } from "../data.js";

const SOURCE_COLORS = ["#1F1A6B", "#2EAADC", "#98A2B3"];

export default function Revenue() {
  const [range, setRange] = useState("30d");
  const plans = usePlans(); // real prices from GET /plans/
  const total = REVENUE_BY_SOURCE.reduce((n, [, v]) => n + v, 0);
  const amount = (p) => (p.plan ? plans[p.plan]?.price_usd : p.amount);

  return (
    <>
      <AdminTitle title="Revenue" sample>
        <select
          className="in !h-11 !w-auto pr-9 text-[15px] font-medium"
          aria-label="Date range"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="30d">Last 30 days</option>
          <option value="12m">Last 12 months</option>
        </select>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "harqtech-payments.csv",
              ["Customer", "Type", "Amount (USD)", "Status"],
              PAYMENTS.map((p) => [p.name, p.type, amount(p) ?? "", p.status]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>

      <div className="grid grid-cols-3 gap-4">
        {REVENUE_STATS.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[1_1_340px] flex-col gap-4">
          <h2 className="text-lg font-bold">Revenue by source</h2>
          {REVENUE_BY_SOURCE.map(([name, v], i) => (
            <BarRow
              key={name}
              label={name}
              value={usd(v)}
              pct={(v / total) * 100}
              color={SOURCE_COLORS[i]}
            />
          ))}
        </section>

        <section className="panel flex min-w-0 flex-[2_1_520px] flex-col">
          <div className="flex items-center justify-between pb-2">
            <h2 className="text-lg font-bold">Recent payments</h2>
            <a href={DJANGO.transactions} target="_blank" rel="noreferrer" className="text-sm font-semibold text-sky-deep hover:underline">
              Real transactions ↗
            </a>
          </div>
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-[30%]" />
              <col />
              <col className="w-[120px]" />
              <col className="w-[120px]" />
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
              {PAYMENTS.map((p, i) => (
                <tr key={p.id} className={i < PAYMENTS.length - 1 ? "border-b border-[#EEF0F4]" : ""}>
                  <td className="truncate py-3 font-semibold">{p.name}</td>
                  <td className="truncate py-3 text-ink-muted">{p.type}</td>
                  <td className="py-3 pr-4 text-right font-semibold tabular-nums">
                    {amount(p) != null ? usd(amount(p)) : "—"}
                  </td>
                  <td className="py-3"><StateChip state={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
