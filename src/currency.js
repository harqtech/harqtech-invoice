// Plans are charged in naira through Paystack. Visitors outside Nigeria see
// the price in US dollars instead (about what their bank will charge them).
//
// Which one shows is decided by the small script in index.html, before the
// first paint: outside Nigeria it sets <html data-cur="usd">, and index.css
// then hides every .cur-ngn element (otherwise every .cur-usd one). Pages
// render both, so the saved (prerendered) pages are right for everyone. The
// visitor's country comes from api/geo.js.

// Naira per US dollar, looked up when the site is built (vite.config.js).
export const NGN_PER_USD = Number(import.meta.env.VITE_NGN_PER_USD) || 1371;

/** About what a naira price is in dollars: ₦3,000 -> "$2.19". */
export function usdFromNaira(ngn) {
  const usd = (Number(ngn) || 0) / NGN_PER_USD;
  const cents = usd > 0 && usd < 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(usd);
}
