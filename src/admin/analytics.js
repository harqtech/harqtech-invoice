// Numbers for the admin Analytics page, worked out from the admin lists:
// users (date_joined, last_login, plan, verified), payments (amount, status,
// paid_at) and invoices / receipts (created_at). Totals come from the lists'
// `count` with filters, so they stay right however many rows there are.

import { adminCall } from "./hooks.jsx";
import { listOf, pick, userPlan } from "./data.js";

/** Period presets: [value, label]. */
export const RANGES = [
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
  ["12m", "12 months"],
];
export const RANGE_WORDS = { "7d": "7 days", "30d": "30 days", "90d": "90 days", "12m": "12 months" };

const PAGE = 100; // rows per request
const MAX_PAGES = 20; // at most 2,000 rows per list

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const firstOfMonth = (d, n = 0) => new Date(d.getFullYear(), d.getMonth() + n, 1);

/** "2026-12-05" in local time. */
export const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const fmt = (d, o) => d.toLocaleDateString("en-GB", o);

/**
 * The chosen period split into columns (days, weeks or months; the last one
 * holds today), plus the period of the same length just before it.
 */
export function periodOf(range, now = new Date()) {
  const today = startOfDay(now);
  const cols = [];
  let prevStart;
  let unit;
  if (range === "12m") {
    unit = "month";
    const first = firstOfMonth(today, -11);
    for (let i = 0; i < 12; i++) {
      const s = firstOfMonth(first, i);
      cols.push({ start: s, end: firstOfMonth(first, i + 1), short: fmt(s, { month: "short" }), long: fmt(s, { month: "long", year: "numeric" }) });
    }
    prevStart = firstOfMonth(first, -12);
  } else if (range === "90d") {
    unit = "week";
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    const first = addDays(monday, -12 * 7);
    for (let i = 0; i < 13; i++) {
      const s = addDays(first, i * 7);
      cols.push({ start: s, end: addDays(s, 7), short: fmt(s, { day: "numeric", month: "short" }), long: `Week of ${fmt(s, { day: "numeric", month: "short", year: "numeric" })}` });
    }
    prevStart = addDays(first, -13 * 7);
  } else {
    unit = "day";
    const n = range === "7d" ? 7 : 30;
    const first = addDays(today, -(n - 1));
    for (let i = 0; i < n; i++) {
      const s = addDays(first, i);
      cols.push({ start: s, end: addDays(s, 1), short: fmt(s, { day: "numeric", month: "short" }), long: fmt(s, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) });
    }
    prevStart = addDays(first, -n);
  }
  return { range, unit, cols, start: cols[0].start, end: cols[cols.length - 1].end, prevStart, today };
}

const time = (iso) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

/** Column index for a date in the period, or -1. */
export function colOf(period, iso) {
  const t = time(iso);
  if (t == null || t < period.start || t >= period.end) return -1;
  return period.cols.findIndex((c) => t >= c.start && t < c.end);
}
/** Whether a date falls in the period just before the chosen one. */
export const inPrevious = (period, iso) => {
  const t = time(iso);
  return t != null && t >= period.prevStart && t < period.start;
};

// ---------------------------------------------------------------- loading

/** Every row of an admin list (up to MAX_PAGES pages), with its total count. */
export async function fetchAll(path, query = {}) {
  const rows = [];
  let count;
  let capped = false;
  for (let page = 1; ; page++) {
    const data = await adminCall(path, { query: { ...query, page, page_size: PAGE } });
    const list = listOf(data);
    rows.push(...list);
    count = typeof data?.count === "number" ? data.count : rows.length;
    if (!data?.next || !list.length) break;
    if (page >= MAX_PAGES) {
      capped = true;
      break;
    }
  }
  return { rows, count, capped };
}

/** How many rows a filtered admin list has (one tiny request). */
export const countRows = (path, query = {}) =>
  adminCall(path, { query: { ...query, page_size: 1 } }).then((d) =>
    typeof d?.count === "number" ? d.count : listOf(d).length,
  );

/** Users and account totals. Totals that fail fall back to the rows. */
export async function loadUsers() {
  const users = await fetchAll("/users/", { ordering: "-date_joined" });
  const settle = (p) => p.then((v) => v, () => null);
  const [total, verified, free, business, pro] = await Promise.all([
    settle(countRows("/users/")),
    settle(countRows("/users/", { is_email_verified: true })),
    settle(countRows("/users/", { plan: "free" })),
    settle(countRows("/users/", { plan: "business" })),
    settle(countRows("/users/", { plan: "pro" })),
  ]);
  const rows = users.rows;
  const byPlan = (code) => rows.filter((u) => userPlan(u) === code).length;
  return {
    ...users,
    total: total ?? users.count,
    verified: verified ?? rows.filter((u) => u.is_email_verified === true).length,
    plans: [
      ["free", free ?? byPlan("free")],
      ["business", business ?? byPlan("business")],
      ["pro", pro ?? byPlan("pro")],
    ],
  };
}

/** Payments, invoices and receipts from the start of the previous period. */
export async function loadActivity(period) {
  const q = { date_from: ymd(period.prevStart), date_to: ymd(period.today) };
  const [tx, inv, rec] = await Promise.allSettled([
    fetchAll("/transactions/", q),
    fetchAll("/invoices/", q),
    fetchAll("/receipts/", q),
  ]);
  const out = (r) => (r.status === "fulfilled" ? r.value : { rows: [], count: 0, error: r.reason });
  return { tx: out(tx), inv: out(inv), rec: out(rec) };
}

// ---------------------------------------------------------------- working out

const zeros = (period) => period.cols.map(() => 0);

/** Per-column counts of rows by a date field, and the totals now / before. */
export function countSeries(period, rows, dateOf) {
  const values = zeros(period);
  let prev = 0;
  for (const r of rows) {
    const d = dateOf(r);
    const i = colOf(period, d);
    if (i >= 0) values[i] += 1;
    else if (inPrevious(period, d)) prev += 1;
  }
  return { values, now: values.reduce((s, v) => s + v, 0), prev };
}

/** When a payment counts: paid_at, else when it was made. */
export const paidAt = (t) => pick(t, "paid_at", "created_at", "date");
/** When a document was made: created_at, else its issue date. */
export const madeAt = (d) => pick(d, "created_at", "issue_date", "date");
const isSuccess = (t) => ["success", "successful", "paid", "completed"].includes(String(t.status || "").toLowerCase());

/** Revenue in the main currency per column, plus payment counts by status. */
export function revenueSeries(period, txRows) {
  const ok = txRows.filter(isSuccess);
  // Main currency: NGN when there is any, else the one with most payments.
  const tally = {};
  ok.forEach((t) => {
    const c = String(t.currency || "NGN").toUpperCase();
    tally[c] = (tally[c] || 0) + 1;
  });
  const currency = tally.NGN ? "NGN" : Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] || "NGN";
  const values = zeros(period);
  const counts = zeros(period);
  let prev = 0;
  const others = {};
  for (const t of ok) {
    const c = String(t.currency || "NGN").toUpperCase();
    const amount = Number(t.amount) || 0;
    const i = colOf(period, paidAt(t));
    if (c !== currency) {
      if (i >= 0) others[c] = (others[c] || 0) + amount;
      continue;
    }
    if (i >= 0) {
      values[i] += amount;
      counts[i] += 1;
    } else if (inPrevious(period, paidAt(t))) prev += amount;
  }
  const status = { success: 0, failed: 0, pending: 0 };
  for (const t of txRows) {
    if (colOf(period, pick(t, "created_at", "paid_at")) < 0) continue;
    const s = String(t.status || "").toLowerCase();
    if (isSuccess(t)) status.success += 1;
    else if (s === "failed" || s === "abandoned" || s === "reversed") status.failed += 1;
    else status.pending += 1;
  }
  return {
    currency,
    values,
    counts,
    now: values.reduce((s, v) => s + v, 0),
    payments: counts.reduce((s, v) => s + v, 0),
    prev,
    others: Object.entries(others),
    status,
  };
}

/** Signed change from `prev` to `now` for a stat tile. */
export function change(now, prev, words) {
  if (!prev && !now) return { text: `None in the previous ${words} either`, dir: 0 };
  if (!prev) return { text: `Up from none in the previous ${words}`, dir: 1 };
  const pct = ((now - prev) / prev) * 100;
  const shown = Math.abs(pct) < 10 ? Math.abs(pct).toFixed(1).replace(/\.0$/, "") : Math.round(Math.abs(pct));
  if (now === prev) return { text: `Same as the previous ${words}`, dir: 0 };
  return { text: `${pct > 0 ? "+" : "−"}${shown}% vs previous ${words}`, dir: pct > 0 ? 1 : -1 };
}

// Chart colours (light surface): categorical slots 1–2, checked for
// colour-blind separation. A lone series always uses blue.
// Series colours come from CSS (index.css, --viz-*) so dark mode can use its own steps.
export const BLUE = "var(--viz-blue)";
export const ORANGE = "var(--viz-orange)";

/** 1234 -> "1,234"; 12345 -> "12K" (axis ticks). */
export const compact = (v) =>
  Math.abs(v) >= 10000
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v)
    : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
