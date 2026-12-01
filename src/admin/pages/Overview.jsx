import { useState } from "react";
import { Link } from "react-router-dom";
import RevenueChart from "../RevenueChart.jsx";
import { AdminTitle, BarRow, PlanChip, StatCard } from "../ui.jsx";
import {
  NEEDS_ATTENTION,
  OVERVIEW_STATS,
  REVENUE_BY_MONTH,
  TEMPLATE_USAGE,
  USERS,
  USERS_BY_PLAN,
  downloadCsv,
} from "../data.js";

const PLAN_COLORS = { Free: "#98A2B3", Business: "#2EAADC", Pro: "#1F1A6B" };

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const fmtJoined = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  const days = Math.round((Date.now() - new Date(y, m - 1, d)) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${MONTHS[m - 1]} ${d}`;
};

export default function Overview() {
  const [range, setRange] = useState("30d");
  const totalUsers = USERS_BY_PLAN.reduce((n, [, v]) => n + v, 0);
  const recent = [...USERS].sort((a, b) => b.joined.localeCompare(a.joined)).slice(0, 5);

  return (
    <>
      <AdminTitle title="Admin overview" sample>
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
              ["Month", "Subscriptions (USD)", "Paid downloads and ads (USD)"],
              REVENUE_BY_MONTH.map((d) => [d.month, d.subscriptions, d.other]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>

      <div className="grid grid-cols-4 gap-4">
        {OVERVIEW_STATS.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="flex flex-wrap items-stretch gap-5">
        <section className="panel flex min-w-0 flex-[2_1_560px] flex-col gap-4">
          <h2 className="text-lg font-bold">Revenue by month</h2>
          <RevenueChart data={REVENUE_BY_MONTH} />
        </section>

        <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <div className="panel flex flex-col gap-4">
            <h2 className="text-lg font-bold">Users by plan</h2>
            {USERS_BY_PLAN.map(([plan, n]) => (
              <BarRow
                key={plan}
                label={plan}
                value={n.toLocaleString("en-US")}
                pct={(n / totalUsers) * 100}
                color={PLAN_COLORS[plan]}
              />
            ))}
          </div>
          <div className="panel flex flex-col">
            <h2 className="pb-2 text-lg font-bold">Needs attention</h2>
            {NEEDS_ATTENTION.map((a, i) => (
              <Link
                key={a.label}
                to={a.to}
                className={`flex items-center justify-between py-2.5 text-sm hover:text-sky-deep ${
                  i < NEEDS_ATTENTION.length - 1 ? "border-b border-[#EEF0F4]" : ""
                }`}
              >
                {a.label}
                <span className={`chip chip-${a.tone}`}>{a.count}</span>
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
              {recent.map((u, i) => (
                <tr key={u.id} className={i < recent.length - 1 ? "border-b border-[#EEF0F4]" : ""}>
                  <td className="truncate py-3 font-semibold">{u.name}</td>
                  <td className="truncate py-3 text-ink-muted">{u.email}</td>
                  <td className="py-3"><PlanChip plan={u.plan} /></td>
                  <td className="py-3 text-ink-muted">{fmtJoined(u.joined)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <h2 className="text-lg font-bold">Template usage</h2>
          {TEMPLATE_USAGE.map(([name, pct, pro]) => (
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
          ))}
        </section>
      </div>
    </>
  );
}
