// Used only by the build (scripts/prerender.mjs), never in the browser: draws
// a public page to HTML so search engines and link previews get its text,
// title and description without running the site's JavaScript.
import { Buffer } from "node:buffer";
import { prerenderToNodeStream } from "react-dom/static";
import { StaticRouter } from "react-router-dom";
import { AppRoutes } from "./App.jsx";
import { ARTICLES } from "./guides/articles.js";
import { PUBLIC_PAGES } from "./site.js";
import { pageMeta, PageMetaReport } from "./usePageMeta.js";

/** Every address the build saves as a finished page. */
export const ROUTES = [...PUBLIC_PAGES, ...ARTICLES.map((a) => `/guides/${a.slug}`)];

/** { html, meta: { title, description, url } } for the page at `url`. */
export async function render(url) {
  let reported = null;
  const report = (m) => {
    reported = m;
  };
  const { prelude } = await prerenderToNodeStream(
    <PageMetaReport value={report}>
      <StaticRouter location={url}>
        <AppRoutes />
      </StaticRouter>
    </PageMetaReport>,
  );
  const chunks = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  const html = Buffer.concat(chunks).toString("utf8");
  if (!reported) throw new Error(`${url} did not set its title (usePageMeta)`);
  return { html, meta: pageMeta(reported.title, reported.description, reported.path ?? url) };
}
