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

// Admin access comes from GET /auth/me/: staff accounts (is_staff) open the
// admin area, and superusers (is_superuser) can also change things there. The
// API checks this on every admin request too (403 permission_denied).
//
// Fallback while the API does not send is_staff yet: these emails count as
// staff. VITE_ADMIN_EMAILS (comma separated, set on Vercel) replaces the list.
export const ADMIN_EMAILS = String(
  import.meta.env.VITE_ADMIN_EMAILS || "bidmus30@gmail.com",
)
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/** True for staff accounts, who can open the admin area. */
export const isAdminUser = (user) => {
  if (!user) return false;
  if (typeof user.is_staff === "boolean") return user.is_staff;
  return ADMIN_EMAILS.includes(String(user.email || "").toLowerCase());
};

/** True for superusers, who can also change plans, templates and users' plans. */
export const isSuperuser = (user) => user?.is_superuser === true;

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

/**
 * The web mailbox for an address, for an "Open Gmail" style button after we
 * email someone. null when we cannot tell (company domains and the like).
 */
export function mailboxFor(email) {
  const d = String(email || "").split("@")[1]?.toLowerCase() || "";
  if (/^(gmail|googlemail)\.com$/.test(d)) return { name: "Gmail", href: "https://mail.google.com/mail/u/0/#inbox" };
  if (/^(yahoo|ymail|rocketmail)\./.test(d)) return { name: "Yahoo Mail", href: "https://mail.yahoo.com/" };
  if (/^(outlook|hotmail|live|msn)\./.test(d)) return { name: "Outlook", href: "https://outlook.live.com/mail/" };
  if (/^(icloud|me|mac)\.com$/.test(d)) return { name: "iCloud Mail", href: "https://www.icloud.com/mail" };
  return null;
}
