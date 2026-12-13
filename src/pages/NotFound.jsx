import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import InfoPage from "../components/InfoPage.jsx";
import { usePageMeta } from "../usePageMeta.js";

const PLACES = [
  ["/", "Home page", "See what Harqtech Invoice can do for your business."],
  ["/create", "Create an invoice", "Make an invoice now and download it with a free account."],
  ["/guides", "Guides", "Help with invoices, receipts, quotes, VAT and getting paid."],
  ["/support", "Help & feedback", "Tell us what you were looking for and we will help."],
];

/** Shown for any address the site does not have (the "404" page). */
export default function NotFound() {
  const { pathname } = useLocation();
  usePageMeta("Page not found", "This page could not be found.", pathname);

  // Keep search engines from listing this page.
  useEffect(() => {
    const tag = document.createElement("meta");
    tag.name = "robots";
    tag.content = "noindex";
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);

  return (
    <InfoPage
      eyebrow="Error 404"
      title="We can't find that page"
      intro="The link may be old, or the address may have a typing mistake. One of these should get you where you were going."
      meta={pathname}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {PLACES.map(([to, label, text], i) => (
          <Link
            key={to}
            to={to}
            data-reveal=""
            style={{ "--d": (i % 2) * 110 }}
            className="lift group flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:border-sky-brand"
          >
            <h2 className="font-display text-xl font-extrabold text-ink group-hover:text-sky-deep">
              {label}
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-muted">{text}</p>
            <span className="mt-auto pt-1 text-sm font-semibold text-sky-deep">Go there →</span>
          </Link>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/" className="btn btn-p btn-lg">
          Back to the home page
        </Link>
        <Link to="/contact" className="btn btn-lg">
          Contact us
        </Link>
      </div>
    </InfoPage>
  );
}
