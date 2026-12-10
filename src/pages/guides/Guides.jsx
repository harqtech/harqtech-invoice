import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { ARTICLES } from "../../guides/articles.js";
import { usePageMeta } from "../../usePageMeta.js";

export default function Guides() {
  usePageMeta(
    "Invoicing guides for every business",
    "Free guides on invoices, receipts, quotes, proforma invoices, credit notes, VAT, sending on WhatsApp and getting paid faster.",
    "/guides",
  );
  return (
    <InfoPage
      wide
      eyebrow="Guides"
      title="Invoicing guides for every business"
      intro="Plain-language help with invoices, receipts, payment terms and tax, so you get paid on time."
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ARTICLES.map((a, i) => (
          <Link
            key={a.slug}
            to={`/guides/${a.slug}`}
            data-reveal=""
            style={{ "--d": (i % 3) * 110 }}
            className="lift group flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:border-sky-brand"
          >
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
              {a.minutes} min read
            </span>
            <h2 className="font-display text-xl font-extrabold leading-snug text-ink group-hover:text-sky-deep">
              {a.title}
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-muted">{a.description}</p>
            <span className="mt-auto pt-2 text-sm font-semibold text-sky-deep">
              Read the guide →
            </span>
          </Link>
        ))}
      </div>
    </InfoPage>
  );
}
