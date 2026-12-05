// Admin helpers: Django admin links, formatting, and small readers for the
// admin API's answers (GET/PATCH/POST /api/v1/admin/...).
//
// The readers accept a few spellings for each field (full_name or name,
// user_email or email, a plan code or a plan object), so a small naming
// difference in the API shows up as data, not as a blank page.
//
// Ads and Support have no backend yet, so those two pages use the SAMPLE
// data at the bottom of this file and say so.

import { API_BASE } from "../api.js";

/** Django admin, e.g. https://harq-api.onrender.com/admin/ */
export const DJANGO_ADMIN_URL = API_BASE.replace(/\/api\/v\d+\/?$/, "") + "/admin/";

/** Django admin's user list: making someone staff is only done there. */
export const DJANGO_USERS = DJANGO_ADMIN_URL + "accounts/user/";

export const PAGE_SIZE = 25;

/** Template document types: [value, label]. */
export const DOC_TYPES = [
  ["invoice", "Invoices"],
  ["receipt", "Receipts"],
  ["both", "Invoices and receipts"],
];

// ---------------------------------------------------------------- readers

/** First value found under any of `keys` ("a.b" reads nested), skipping empty ones. */
export function pick(o, ...keys) {
  for (const k of keys) {
    const v = k.split(".").reduce((x, p) => (x == null ? undefined : x[p]), o);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

/** Rows of a list answer: a plain array, or DRF's { count, results }. */
export const listOf = (data) =>
  Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];

/** "failed_payments" -> "Failed payments" */
export const human = (key) => {
  const s = String(key ?? "").replace(/[_-]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "";
};

export const personEmail = (o) =>
  pick(o, "email", "user_email", "owner_email", "customer_email", "user.email", "owner.email") || "";

export const personName = (o) =>
  pick(o, "full_name", "name", "user_full_name", "user_name", "owner_name", "user.full_name", "owner.full_name") ||
  [o?.first_name, o?.last_name].filter(Boolean).join(" ") ||
  personEmail(o) ||
  "—";

/** Plan code from a code string or a plan object: "free" | "business" | "pro" | ... */
export const planCode = (v) => {
  const p = v && typeof v === "object" ? pick(v, "code", "plan_code", "plan", "slug") : v;
  return p && typeof p === "object" ? planCode(p) : String(p || "free").toLowerCase();
};

/** Plan of a user row: plan_code, plan (code or object) or plan_summary. */
export const userPlan = (u) =>
  planCode(pick(u, "plan_code", "plan", "current_plan", "plan_summary"));

/** A number from a count or from an object that holds one ({ total }, { count }). */
export const countOf = (v) => {
  if (v == null) return null;
  if (isNumeric(v)) return Number(v);
  if (typeof v === "object" && !Array.isArray(v)) {
    const t = pick(v, "total", "count", "all");
    return t == null ? null : countOf(t);
  }
  return null;
};

const isNumeric = (v) =>
  typeof v === "number" || (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)));

/** [key, number] pairs of an object's plain numeric fields, e.g. { active: 3, new_30d: 1 }. */
export const numberEntries = (o, skip = []) =>
  o && typeof o === "object" && !Array.isArray(o)
    ? Object.entries(o)
        .filter(([k, v]) => !skip.includes(k) && isNumeric(v))
        .map(([k, v]) => [k, Number(v)])
    : [];

// ---------------------------------------------------------------- formatting

/** Money in any currency, e.g. fmtMoney(1548, "NGN") -> "₦1,548". */
export const fmtMoney = (n, currency = "NGN") => {
  const v = Number(n);
  if (n == null || n === "" || !Number.isFinite(v)) return "—";
  try {
    return v.toLocaleString("en-US", {
      style: "currency",
      currency: String(currency || "NGN").toUpperCase(),
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: v % 1 ? 2 : 0,
    });
  } catch {
    return `${currency} ${v.toLocaleString("en-US")}`;
  }
};

export const fmtNum = (v) => (v == null || v === "" ? "—" : Number(v).toLocaleString("en-US"));

const asDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "Nov 19, 2026" */
export const fmtDay = (iso) =>
  asDate(iso)?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) ??
  (iso ? String(iso) : "—");

/** "Nov 19, 2026, 14:05" */
export const fmtDateTime = (iso) =>
  asDate(iso)?.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }) ?? (iso ? String(iso) : "—");

/** "Today", "Yesterday" or "Nov 19" */
export const fmtAgo = (iso) => {
  const d = asDate(iso);
  if (!d) return iso ? String(iso) : "—";
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 864e5);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** Turns rows into a CSV file and downloads it. */
export function downloadCsv(filename, header, rows) {
  const cell = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------------------------------------------------------------- SAMPLE data
// Only for Ads and Support, which have no backend yet.

export const usd = (n) =>
  Number.isFinite(Number(n))
    ? Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Number(n) % 1 ? 2 : 0 })
    : "—";

export const AD_STATS = [
  { label: "Ad revenue this month", value: "$1,580" },
  { label: "Impressions", value: "412,900" },
  { label: "Click rate", value: "1.4%" },
];

export const AD_PLACEMENTS = [
  { id: "landing", name: "Landing page banner", impressions: 128400, revenue: 410, audience: "Everyone", on: true },
  { id: "dashboard", name: "Dashboard sidebar", impressions: 96200, revenue: 380, audience: "Free plan", on: true },
  { id: "generator", name: "Invoice generator, below preview", impressions: 142700, revenue: 560, audience: "Free plan", on: true },
  { id: "download", name: "Download page, before PDF", impressions: 45600, revenue: 230, audience: "Free plan", on: false },
];

export const AD_RULES = [
  { id: "hide_paid", label: "Hide all ads for Business and Pro plans", on: true },
  { id: "paid_skip", label: "Offer a paid download that skips the ad", on: true },
  { id: "no_auth_ads", label: "Never show ads on sign in and sign up", on: true },
];

export const TICKETS = [
  { id: 1, subject: "PDF is cut off on page 2", from: "Amara Okafor", email: "amara@example.com", plan: "Free plan", when: "12 minutes ago", state: "new", status: "open", body: "When I download my invoice the last line item is cut off at the bottom of page 1 and the total is missing. I used the Modern template with 14 items." },
  { id: 2, subject: "Payment failed but I was charged", from: "Priya Nair", email: "priya@example.com", plan: "Business plan", when: "1 hour ago", state: "new", status: "open", body: "My card was charged for the Business plan but the app still says my payment failed and I am on the Free plan." },
  { id: 3, subject: "How do I remove the footer?", from: "Zanele Dlamini", email: "zanele@example.com", plan: "Business plan", when: "yesterday", state: "open", status: "open", body: "I upgraded last week but the Harqtech footer still shows on my invoices. How do I remove it?" },
  { id: 4, subject: "Change my currency to naira", from: "Daniel Reyes", email: "daniel@example.com", plan: "Business plan", when: "yesterday", state: "open", status: "waiting", body: "I want all new invoices in NGN. Where do I change the default currency?" },
  { id: 5, subject: "Request a Creative template change", from: "Tobias Lindqvist", email: "tobias@example.com", plan: "Pro plan", when: "Nov 18", state: "open", status: "closed", body: "Could the Creative template show the logo on the right instead of the left?" },
];
