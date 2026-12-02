import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'

// Google AdSense needs /ads.txt on the site. When VITE_ADSENSE_CLIENT
// (ca-pub-...) is set, the build writes it automatically.
function adsTxt(client) {
  return {
    name: 'ads-txt',
    generateBundle() {
      if (!client) return
      const pub = client.trim().replace(/^ca-/, '')
      this.emitFile({
        type: 'asset',
        fileName: 'ads.txt',
        source: `google.com, ${pub}, DIRECT, f08c47fec0942fa0
`,
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), adsTxt(env.VITE_ADSENSE_CLIENT)],
  }
})
