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

// Admin accounts. Signing in on the normal Sign in page with one of these
// emails opens the admin area; nobody else can open it. The API does not say
// which accounts are staff, so the list lives here. VITE_ADMIN_EMAILS
// (comma separated, set on Vercel) replaces it without a code change.
export const ADMIN_EMAILS = String(
  import.meta.env.VITE_ADMIN_EMAILS || "bidmus30@gmail.com",
)
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/** True when the signed-in account's email is an admin email. */
export const isAdminUser = (user) =>
  Boolean(user && ADMIN_EMAILS.includes(String(user.email || "").toLowerCase()));

/**
 * Should this person see ads? Visitors without an account (free tools) do.
 * Signed-in accounts follow their plan's show_ads flag from /auth/me/
 * (true on Free). Paid plans and admins never see ads.
 */
export const adsEnabledFor = (user) => {
  if (!user) return true;
  if (isAdminUser(user)) return false;
  const p = user.plan;
  if (p && typeof p === "object" && typeof p.show_ads === "boolean") return p.show_ads;
  return planCodeOf(user) === "free";
};
