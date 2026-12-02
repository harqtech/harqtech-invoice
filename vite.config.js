import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'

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

// Harqtech's AdSense publisher ID (public: Google shows it in every page's code).
// VITE_ADSENSE_CLIENT on Vercel replaces it without a code change.
const ADSENSE_CLIENT = 'ca-pub-4297631537540138'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), adsense(env.VITE_ADSENSE_CLIENT || ADSENSE_CLIENT)],
  }
})
