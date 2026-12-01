import { session } from "./api.js";

export const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British pound" },
  { code: "NGN", symbol: "₦", name: "Nigerian naira" },
  { code: "GHS", symbol: "GH₵", name: "Ghanaian cedi" },
  { code: "KES", symbol: "KSh", name: "Kenyan shilling" },
  { code: "ZAR", symbol: "R", name: "South African rand" },
  { code: "INR", symbol: "₹", name: "Indian rupee" },
];

export const money = (n, code) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: code }).format(
    Number.isFinite(n) ? n : 0,
  );

export function totals(items, discountPct, taxPct) {
  const subtotal = items.reduce(
    (s, i) => s + (Number(i.qty) || 0) * (Number(i.price) || 0),
    0,
  );
  const discount = subtotal * ((Number(discountPct) || 0) / 100);
  const taxable = subtotal - discount;
  const tax = taxable * ((Number(taxPct) || 0) / 100);
  return { subtotal, discount, tax, total: taxable + tax };
}

export const uid = () => Math.random().toString(36).slice(2, 9);
const iso = (d) => d.toISOString().slice(0, 10);
export const today = () => iso(new Date());
export const inDays = (n) => iso(new Date(Date.now() + n * 864e5));

/**
 * The signed-in user's plan code ("free", "business", "pro").
 * /auth/me/ sends plan as an object ({ code, name, limits, usage }); older
 * responses sent a plain string. Accept both.
 */
export const planCodeOf = (user) => {
  const p = user?.plan;
  return String((p && typeof p === "object" ? p.code : p) || "free").toLowerCase();
};

// Admin accounts. The API does not say which accounts are staff, so list them
// in VITE_ADMIN_EMAILS (comma separated) on Vercel / in .env.
export const ADMIN_EMAILS = String(import.meta.env.VITE_ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/**
 * True for staff/superusers (when the API says so), listed admin emails, or
 * whoever signed in on the admin sign-in page (/admin/login) in this browser.
 */
export const isAdminUser = (user) =>
  Boolean(
    user &&
      (user.is_staff === true ||
        user.is_superuser === true ||
        session.admin ||
        ADMIN_EMAILS.includes(String(user.email || "").toLowerCase())),
  );
