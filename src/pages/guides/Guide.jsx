import { Link, Navigate, useParams } from "react-router-dom";
import AdSlot from "../../components/AdSlot.jsx";
import InfoPage from "../../components/InfoPage.jsx";
import { ARTICLES, articleBySlug, fmtDate } from "../../guides/articles.js";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

/** One block of an article (see guides/articles.js). */
function Block({ b }) {
  if (b.h) return <h2>{b.h}</h2>;
  if (b.p) return <p>{b.p}</p>;
  if (b.ul)
    return (
      <ul>
        {b.ul.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    );
  if (b.ol)
    return (
      <ol>
        {b.ol.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    );
  if (b.table)
    return (
      <div className="table-wrap">
        <table className={b.table.amounts ? "amounts" : undefined}>
          <thead>
            <tr>
              {b.table.head.map((t, i) => (
                <th key={i}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.table.rows.map((r) => (
              <tr key={r.join("|")}>
                {r.map((t, i) => (
                  <td key={i} className={i === 0 ? "font-medium text-ink" : ""}>
                    {t}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (b.tip)
    return (
      <div className="tip">
        <p className="!mb-3">{b.tip}</p>
        <Link to="/create" className="btn btn-p !text-navy !no-underline">
          Create a free invoice
        </Link>
      </div>
    );
  return null;
}

export default function Guide() {
  const { slug } = useParams();
  const a = articleBySlug(slug);
  usePageMeta(a?.title, a?.description, a ? `/guides/${a.slug}` : undefined);
  if (!a) return <Navigate to="/guides" replace />;
  const more = ARTICLES.filter((x) => x.slug !== a.slug).slice(0, 3);

  return (
    <InfoPage
      eyebrow="Guide"
      title={a.title}
      intro={a.description}
      meta={`${fmtDate(a.published)} · ${a.minutes} min read · ${SITE.name}`}
    >
      <article className="doc">
        {a.body.map((b, i) => (
          <Block key={i} b={b} />
        ))}
      </article>

      <AdSlot placement="guide-article" className="mt-10" />

      <nav aria-label="More guides" className="mt-12 flex flex-col gap-4">
        <h2 className="font-display text-xl font-extrabold text-ink">More guides</h2>
        <div className="grid gap-3">
          {more.map((m) => (
            <Link
              key={m.slug}
              to={`/guides/${m.slug}`}
              className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-surface px-5 py-4 transition hover:border-sky-brand"
            >
              <span className="font-semibold text-ink">{m.title}</span>
              <span className="text-sm text-ink-muted">{m.description}</span>
            </Link>
          ))}
        </div>
        <Link to="/guides" className="text-sm font-semibold text-sky-deep underline underline-offset-2">
          All guides
        </Link>
      </nav>
    </InfoPage>
  );
}
