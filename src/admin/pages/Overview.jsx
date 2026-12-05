import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import {
  BLUE,
  ORANGE,
  RANGES,
  RANGE_WORDS,
  change,
  compact,
  countSeries,
  loadActivity,
  loadUsers,
  madeAt,
  periodOf,
  revenueSeries,
} from "../analytics.js";
import { ColumnChart, MeterList, StatTile } from "../charts.jsx";
import { fmtAgo, fmtMoney, fmtNum, human, pick, personName, userPlan } from "../data.js";
import { useAdmin } from "../hooks.jsx";
import { AdminProblem, AdminTitle, BarRow, PlanChip, Seg, StateChip } from "../ui.jsx";

/** Where each "needs attention" item leads, by words in its name. */
const ATTENTION_LINKS = [
  [/webhook/i, "/admin/webhooks?has_error=true"],
  [/expir/i, "/admin/subscriptions?expiring_in=7"],
  [/fail|transaction|payment/i, "/admin/payments?status=failed"],
  [/verif|unconfirmed/i, "/admin/users?is_email_verified=false"],
  [/inactive|deactivat|suspend/i, "/admin/users?is_active=false"],
];
const ATTENTION_KEYS = ["needs_attention", "attention", "items_needing_attention", "attention_items"];

/** [[label, count, link]] from { failed_transactions: 2 } or [{ key|label, count }]. */
function readAttention(v) {
  const num = (x) => (x == null || Number.isNaN(Number(x)) ? null : Number(x));
  const rows = Array.isArray(v)
    ? v.map((x) => [pick(x, "label", "title", "key", "code", "type") || "Item", num(pick(x, "count", "total", "value")) ?? 0, pick(x, "link", "url")])
    : Object.entries(v || {}).map(([k, x]) => [k, num(x) ?? (Array.isArray(x) ? x.length : 0), null]);
  return rows.map(([label, n, link]) => [
    human(label),
    n,
    link && String(link).startsWith("/admin") ? link : ATTENTION_LINKS.find(([re]) => re.test(label))?.[1] || null,
  ]);
}

/**
 * Loads with `fn` whenever `key` changes. While a new answer loads the last
 * one stays (charts dim instead of blanking).
 */
function useLoad(key, fn) {
  const [st, setSt] = useState({ key: null, data: null, error: null });
  const run = useRef(fn);
  useEffect(() => {
    run.current = fn;
  });
  useEffect(() => {
    let live = true;
    run
      .current()
      .then((data) => live && setSt({ key, data, error: null }))
      .catch((error) => live && setSt((s) => ({ key, data: s.data, error })));
    return () => {
      live = false;
    };
  }, [key]);
  return { data: st.data, error: st.key === key ? st.error : null, loading: st.key !== key };
}

function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`panel flex min-w-0 flex-col gap-4 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const PanelLink = ({ to, children }) => (
  <Link to={to} className="text-sm font-semibold text-sky-deep hover:underline">
    {children}
  </Link>
);

export default function Overview() {
  const [params, setParams] = useSearchParams();
  const range = RANGES.some(([k]) => k === params.get("range")) ? params.get("range") : "30d";
  const words = RANGE_WORDS[range];
  const [tick, setTick] = useState(0);
  const [stamp, setStamp] = useState(() => new Date());

  // The period is fixed per range and refresh, so its columns stay put.
  const period = useMemo(() => periodOf(range, stamp), [range, stamp]);
  const users = useLoad(`users:${tick}`, loadUsers);
  const activity = useLoad(`activity:${range}:${tick}`, () => loadActivity(period));
  const stats = useAdmin("/stats/", { range }, tick);

  const u = users.data;
  const a = activity.data;
  const view = useMemo(() => {
    if (!u || !a) return null;
    const signups = countSeries(period, u.rows, (x) => pick(x, "date_joined", "created_at"));
    const inv = countSeries(period, a.inv.rows, madeAt);
    const rec = countSeries(period, a.rec.rows, madeAt);
    const money = revenueSeries(period, a.tx.rows);
    const t0 = period.start.getTime();
    const active = u.rows.filter((x) => {
      const t = x.last_login ? new Date(x.last_login).getTime() : NaN;
      return t >= t0;
    }).length;
    const withBusiness = u.rows.filter((x) => Number(pick(x, "business_count", "businesses_count")) > 0).length;
    const paid = u.plans.filter(([code]) => code !== "free").reduce((s, [, n]) => s + n, 0);
    return { signups, inv, rec, money, active, withBusiness, paid };
  }, [u, a, period]);

  const setRange = (r) => setParams(r === "30d" ? {} : { range: r }, { replace: true });
  const refresh = () => {
    setStamp(new Date());
    setTick((t) => t + 1);
  };

  const title = (
    <AdminTitle title="Analytics" subtitle="How Harqtech Invoice is doing: sign-ups, money in and what people make.">
      <Seg label="Period" value={range} options={RANGES.map(([k, l]) => [k, `Last ${l}`])} onChange={setRange} />
      <button type="button" className="btn h-10 text-sm" onClick={refresh} disabled={users.loading || activity.loading}>
        Refresh
      </button>
    </AdminTitle>
  );

  if (!view) {
    const err = users.error || activity.error;
    return (
      <>
        {title}
        {err ? (
          <AdminProblem missing={err.status === 404 || err.status === 405} error={err.status === 404 ? null : err} />
        ) : (
          <Loading label="Working out the numbers…" />
        )}
      </>
    );
  }

  const { signups, inv, rec, money, active, withBusiness, paid } = view;
  const dim = users.loading || activity.loading;
  const cur = money.currency;
  const plans = [...u.plans].sort((x, y) => y[1] - x[1]);
  const planTotal = plans.reduce((s, [, n]) => s + n, 0);
  const s = stats.data;
  const attention = s ? readAttention(ATTENTION_KEYS.map((k) => s[k]).find((v) => v != null)) : [];
  const failedLists = [["payments", a.tx], ["invoices", a.inv], ["receipts", a.rec]].filter(([, x]) => x.error);
  const capped = [u.capped && "accounts", a.tx.capped && "payments", a.inv.capped && "invoices", a.rec.capped && "receipts"].filter(Boolean);
  const pays = money.status;
  const payTotal = pays.success + pays.failed + pays.pending;

  return (
    <>
      {title}
      <p className="-mt-3 text-[13px] text-ink-muted" role="status">
        {dim
          ? "Updating…"
          : `Last ${words}, up to today. Updated ${stamp.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`}
        {capped.length > 0 && ` Charts use the newest 2,000 ${capped.join(", ")}.`}
      </p>
      {failedLists.length > 0 && (
        <p className="rounded-xl bg-[#FFF1CC] px-4 py-2.5 text-sm text-[#7A4B00]">
          Could not load {failedLists.map(([n]) => n).join(" and ")}: {failedLists[0][1].error?.message || "server error"}. Those numbers show as zero.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="New sign-ups" value={fmtNum(signups.now)} delta={change(signups.now, signups.prev, words)} dim={dim} />
        <StatTile label={`Revenue (${cur})`} value={fmtMoney(money.now, cur)} delta={change(money.now, money.prev, words)} dim={dim} />
        <StatTile
          label="Invoices and receipts made"
          value={fmtNum(inv.now + rec.now)}
          delta={change(inv.now + rec.now, inv.prev + rec.prev, words)}
          dim={dim}
        />
        <StatTile
          label="Active users"
          value={fmtNum(active)}
          note={`Signed in during the last ${words}, of ${fmtNum(u.total)} accounts`}
          dim={dim}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="Sign-ups" action={<span className="text-sm text-ink-muted">{fmtNum(signups.now)} new accounts</span>}>
          <ColumnChart
            label={`Sign-ups per ${period.unit}, last ${words}`}
            cols={period.cols}
            series={[{ name: "Sign-ups", color: BLUE, values: signups.values }]}
            format={(v) => `${fmtNum(v)} sign-up${v === 1 ? "" : "s"}`}
            unit={period.unit}
            empty={`No sign-ups in the last ${words}.`}
            dim={dim}
          />
        </Panel>
        <Panel title={`Revenue (${cur})`} action={<PanelLink to="/admin/payments?status=success">Payments</PanelLink>}>
          <ColumnChart
            label={`Revenue in ${cur} per ${period.unit}, last ${words}`}
            cols={period.cols}
            series={[{ name: `Revenue (${cur})`, color: BLUE, values: money.values }]}
            format={(v) => fmtMoney(v, cur)}
            axisFormat={(v) => (v ? `${fmtMoney(0, cur).replace(/[\d.,\s]/g, "")}${compact(v)}` : "0")}
            whole={false}
            detail={(i) => `${fmtNum(money.counts[i])} payment${money.counts[i] === 1 ? "" : "s"}`}
            unit={period.unit}
            empty={`No successful payments in the last ${words}.`}
            dim={dim}
          />
          {money.others.length > 0 && (
            <p className="text-[13px] text-ink-muted">
              Also received: {money.others.map(([c, v]) => fmtMoney(v, c)).join(", ")}.
            </p>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
        <Panel
          title="Invoices and receipts made"
          action={<PanelLink to="/admin/documents">See them</PanelLink>}
        >
          <ColumnChart
            label={`Invoices and receipts made per ${period.unit}, last ${words}`}
            cols={period.cols}
            series={[
              { name: "Invoices", color: BLUE, values: inv.values },
              { name: "Receipts", color: ORANGE, values: rec.values },
            ]}
            format={fmtNum}
            unit={period.unit}
            empty={`Nothing made in the last ${words}.`}
            dim={dim}
          />
          <p className="text-sm text-ink-muted">
            <b className="font-semibold text-ink">{fmtNum(inv.now)}</b> invoices and{" "}
            <b className="font-semibold text-ink">{fmtNum(rec.now)}</b> receipts in the last {words}.
          </p>
        </Panel>

        <div className="grid min-w-0 gap-5 lg:grid-cols-2 xl:flex xl:flex-col">
          <Panel title="Users by plan" action={<PanelLink to="/admin/users">All users</PanelLink>}>
            {plans.map(([code, n]) => (
              <Link key={code} to={`/admin/users?plan=${code}`} className="rounded-lg hover:bg-app">
                <BarRow
                  label={<PlanChip plan={code} small />}
                  value={`${fmtNum(n)}${planTotal ? ` · ${Math.round((n / planTotal) * 100)}%` : ""}`}
                  pct={planTotal ? (n / planTotal) * 100 : 0}
                  color={BLUE}
                />
              </Link>
            ))}
          </Panel>
          <Panel title="Account health">
            <MeterList
              rows={[
                { name: "Verified their email", value: u.verified, total: u.total },
                { name: "Set up a business", value: withBusiness, total: u.rows.length },
                { name: `Signed in, last ${words}`, value: active, total: u.total },
                { name: "On a paid plan", value: paid, total: u.total },
              ]}
            />
            {u.total > u.verified && (
              <PanelLink to="/admin/users?is_email_verified=false">
                See the {fmtNum(u.total - u.verified)} unverified accounts
              </PanelLink>
            )}
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Payments" action={<PanelLink to="/admin/payments">All payments</PanelLink>}>
          <p className="text-sm text-ink-muted">
            {payTotal
              ? `${Math.round((pays.success / payTotal) * 100)}% of ${fmtNum(payTotal)} payment attempts went through in the last ${words}.`
              : `No payment attempts in the last ${words}.`}
          </p>
          <ul className="flex flex-col">
            {[
              ["success", pays.success],
              ["failed", pays.failed],
              ["pending", pays.pending],
            ].map(([k, n]) => (
              <li key={k}>
                <Link
                  to={`/admin/payments?status=${k}`}
                  className="flex items-center justify-between gap-3 border-b border-[#EEF0F4] py-2.5 text-sm last:border-0 hover:text-sky-deep"
                >
                  <StateChip state={k} />
                  <b className="font-semibold tabular-nums">{fmtNum(n)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Newest accounts" action={<PanelLink to="/admin/users">All users</PanelLink>}>
          {u.rows.length === 0 ? (
            <p className="text-sm text-ink-muted">No accounts yet.</p>
          ) : (
            <ul className="flex flex-col">
              {u.rows.slice(0, 6).map((x) => (
                <li key={x.id ?? x.email}>
                  <Link
                    to={`/admin/users?q=${encodeURIComponent(x.email || "")}`}
                    className="flex items-center justify-between gap-3 border-b border-[#EEF0F4] py-2 text-sm last:border-0 hover:text-sky-deep"
                  >
                    <span className="flex min-w-0 flex-col">
                      <b className="truncate font-semibold">{personName(x)}</b>
                      <span className="truncate text-xs text-ink-muted">
                        {x.email}
                        {x.is_email_verified === false ? " · not verified" : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <PlanChip plan={userPlan(x)} small />
                      <span className="text-xs text-ink-muted">{fmtAgo(pick(x, "date_joined", "created_at"))}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Needs attention">
          {attention.length === 0 ? (
            <p className="text-sm text-ink-muted">{stats.loading ? "Checking…" : "Nothing needs attention."}</p>
          ) : (
            <ul className="flex flex-col">
              {attention.map(([label, n, to]) => {
                const row = (
                  <>
                    {label}
                    <span className={`chip ${n ? "chip-over" : "chip-draft"}`}>{fmtNum(n)}</span>
                  </>
                );
                const cls = "flex items-center justify-between gap-3 border-b border-[#EEF0F4] py-2.5 text-sm last:border-0";
                return (
                  <li key={label}>
                    {to ? (
                      <Link to={to} className={`${cls} hover:text-sky-deep`}>
                        {row}
                      </Link>
                    ) : (
                      <div className={cls}>{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
