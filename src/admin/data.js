// Admin data.
//
// The API has no admin endpoints yet, so the numbers, people and tickets here
// are SAMPLE DATA taken from the design. Pages that use it show a "Sample data"
// chip. When admin endpoints exist, swap each export for a request() call.
//
// Real data already used by the admin pages: plans and prices (GET /plans/)
// and the template list (GET /templates/).

import { API_BASE } from "../api.js";

/** Django admin, e.g. https://harq-api.onrender.com/admin/ */
export const DJANGO_ADMIN_URL = API_BASE.replace(/\/api\/v\d+\/?$/, "") + "/admin/";

/** Sections of your Django admin, for "make this change there for now" links. */
export const DJANGO = {
  users: DJANGO_ADMIN_URL + "accounts/user/",
  plans: DJANGO_ADMIN_URL + "billing/plan/",
  subscriptions: DJANGO_ADMIN_URL + "billing/subscription/",
  transactions: DJANGO_ADMIN_URL + "billing/transaction/",
  templates: DJANGO_ADMIN_URL + "templates_app/documenttemplate/",
};

/** Django admin's user list, searched for one email. */
export const djangoUserSearch = (email) =>
  `${DJANGO.users}?q=${encodeURIComponent(email || "")}`;

export const OVERVIEW_STATS = [
  { label: "Total users", value: "12,480", note: "+342 this month", up: true },
  { label: "Paid subscribers", value: "1,126", note: "+58 this month", up: true },
  { label: "Monthly revenue", value: "$18,940", note: "+6.2% vs last month", up: true },
  { label: "Documents created", value: "94,310", note: "18,204 this month" },
];

// Last 12 months, in US dollars.
export const REVENUE_BY_MONTH = [
  ["Dec", 6950, 2780],
  ["Jan", 7760, 2980],
  ["Feb", 8760, 3180],
  ["Mar", 9540, 3380],
  ["Apr", 10330, 3770],
  ["May", 11530, 3970],
  ["Jun", 12320, 4370],
  ["Jul", 12510, 4570],
  ["Aug", 12900, 4370],
  ["Sep", 13310, 4560],
  ["Oct", 13700, 4650],
  ["Nov", 14210, 4730],
].map(([month, subscriptions, other]) => ({ month, subscriptions, other }));

export const USERS_BY_PLAN = [
  ["Free", 11354],
  ["Business", 842],
  ["Pro", 284],
];

export const NEEDS_ATTENTION = [
  { label: "Failed payments", count: 3, tone: "over", to: "/admin/subscriptions" },
  { label: "Open support tickets", count: 7, tone: "pend", to: "/admin/support" },
  { label: "Flagged accounts", count: 2, tone: "pend", to: "/admin/users" },
];

export const TEMPLATE_USAGE = [
  ["Modern", 38, false],
  ["Minimal", 22, false],
  ["Professional", 18, false],
  ["Creative", 12, true],
  ["Classic", 10, true],
];

export const USERS = [
  { id: 1, name: "Daniel Reyes", email: "daniel@example.com", plan: "business", docs: 64, status: "active", joined: "2026-11-19", lastActive: "Today" },
  { id: 2, name: "Amara Okafor", email: "amara@example.com", plan: "free", docs: 3, status: "active", joined: "2026-11-30", lastActive: "Today" },
  { id: 3, name: "Tobias Lindqvist", email: "tobias@example.com", plan: "pro", docs: 412, status: "active", joined: "2026-11-18", lastActive: "Yesterday" },
  { id: 4, name: "Priya Nair", email: "priya@example.com", plan: "free", docs: 8, status: "payment_failed", joined: "2026-11-18", lastActive: "3 days ago" },
  { id: 5, name: "Zanele Dlamini", email: "zanele@example.com", plan: "business", docs: 27, status: "active", joined: "2026-11-17", lastActive: "Today" },
  { id: 6, name: "Liam Moreau", email: "liam@example.com", plan: "free", docs: 1, status: "suspended", joined: "2026-10-02", lastActive: "Nov 2" },
];
export const USERS_TOTAL = 12480;

export const SUBSCRIPTION_STATS = [
  { label: "Active subscriptions", value: "1,126" },
  { label: "Monthly recurring", value: "$14,210" },
  { label: "Cancelled this month", value: "21" },
  { label: "Failed payments", value: "3", danger: true },
];

export const SUBSCRIPTIONS = [
  { id: 1, name: "Daniel Reyes", plan: "business", renews: "Dec 19, 2026", status: "active" },
  { id: 2, name: "Tobias Lindqvist", plan: "pro", renews: "Dec 18, 2026", status: "active" },
  { id: 3, name: "Priya Nair", plan: "business", renews: "Nov 18, 2026", status: "past_due" },
  { id: 4, name: "Zanele Dlamini", plan: "business", renews: "Dec 12, 2026", status: "active" },
  { id: 5, name: "Liam Moreau", plan: "business", renews: "Ended Nov 2", status: "cancelled" },
];

export const REVENUE_STATS = [
  { label: "Total revenue", value: "$18,940" },
  { label: "Refunds", value: "$210" },
  { label: "Average per paying user", value: "$16.80" },
];

export const REVENUE_BY_SOURCE = [
  ["Subscriptions", 14210],
  ["Paid downloads", 3150],
  ["Ads", 1580],
];

export const PAYMENTS = [
  { id: 1, name: "Daniel Reyes", type: "Business subscription", plan: "business", status: "paid" },
  { id: 2, name: "Amara Okafor", type: "Paid download", amount: 2, status: "paid" },
  { id: 3, name: "Priya Nair", type: "Business subscription", plan: "business", status: "failed" },
  { id: 4, name: "Tobias Lindqvist", type: "Pro subscription", plan: "pro", status: "paid" },
  { id: 5, name: "Liam Moreau", type: "Business subscription", plan: "business", status: "refunded" },
];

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

/** Money in any currency, e.g. fmtMoney(1548, "NGN") -> "₦1,548". */
export const fmtMoney = (n, currency = "USD") => {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  try {
    return v.toLocaleString("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: v % 1 ? 2 : 0,
    });
  } catch {
    return `${currency} ${v.toLocaleString("en-US")}`;
  }
};

/** Short month name from "2026-11" or a date string. */
export const monthLabel = (s) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(s || ""));
  return m
    ? "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[Number(m[2]) - 1]
    : String(s || "");
};

/** "Nov 19, 2026" from an ISO date / datetime. */
export const fmtDay = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? String(iso)
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

/** "Today", "Yesterday" or "Nov 19" from an ISO date / datetime. */
export const fmtAgo = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 864e5);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export const RANGE_LABEL = { "7d": "last 7 days", "30d": "last 30 days", "12m": "last 12 months" };

export const usd = (n) =>
  Number.isFinite(Number(n))
    ? Number(n).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Number(n) % 1 ? 2 : 0 })
    : "—";

export const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
