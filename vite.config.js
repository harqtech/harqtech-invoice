import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import { ARTICLES } from './src/guides/articles.js'
import { PUBLIC_PAGES, SITE } from './src/site.js'

// Google AdSense site verification. With a publisher ID (ca-pub-...) the build:
//   * writes /ads.txt,
//   * adds <meta name="google-adsense-account"> to every page, and
//   * adds the AdSense code snippet (adsbygoogle.js) to every page's <head>.
// Any one of them lets AdSense verify the site. None shows ads by itself while
// Auto ads stay off in AdSense: ads only appear in the ad spaces (AdSlot), for
// visitors and Free-plan users.
function adsense(client) {
  const id = (client || '').trim()
  return {
    name: 'adsense-verification',
    transformIndexHtml(html) {
      if (!id) return html
      return html.replace(
        '</head>',
        `    <meta name="google-adsense-account" content="${id}" />\n` +
          `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${id}"\n` +
          `     crossorigin="anonymous"></script>\n  </head>`,
      )
    },
    generateBundle() {
      if (!id) return
      this.emitFile({
        type: 'asset',
        fileName: 'ads.txt',
        source: `google.com, ${id.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`,
      })
    },
  }
}

// Search engines: /sitemap.xml lists the public pages and every guide, and
// /robots.txt points to it and keeps crawlers out of the signed-in app.
function seoFiles() {
  return {
    name: 'seo-files',
    generateBundle() {
      // Only the browser build writes these (not the page-rendering build).
      if (this.environment?.config?.build?.ssr) return
      const urls = [
        ...PUBLIC_PAGES.map((p) => ({ loc: p, lastmod: null })),
        ...ARTICLES.map((a) => ({ loc: `/guides/${a.slug}`, lastmod: a.published })),
      ]
      const xml =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        urls
          .map(
            (u) =>
              `  <url><loc>${SITE.url}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`,
          )
          .join('\n') +
        '\n</urlset>\n'
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml })
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: [
          'User-agent: *',
          'Allow: /',
          'Disallow: /app',
          'Disallow: /admin',
          'Disallow: /billing',
          '',
          `Sitemap: ${SITE.url}/sitemap.xml`,
          '',
        ].join('\n'),
      })
    },
  }
}

// Harqtech's AdSense publisher ID (public: Google shows it in every page's code).
// VITE_ADSENSE_CLIENT on Vercel replaces it without a code change.
const ADSENSE_CLIENT = 'ca-pub-4297631537540138'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), adsense(env.VITE_ADSENSE_CLIENT || ADSENSE_CLIENT), seoFiles()],
  }
})
