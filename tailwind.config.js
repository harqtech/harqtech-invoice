// Colours are CSS variables (set in src/index.css) so the signed-in app can
// switch to dark mode: html.dark swaps every value at once. Navy stays the
// same in both themes (headers, chips, buttons with white text).
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        sky: { brand: v('sky-brand'), deep: v('sky-deep'), soft: v('sky-soft'), tint: v('sky-tint'), line: v('sky-line') },
        navy: { DEFAULT: '#1F1A6B', dark: '#14104D', ink: v('navy-ink') },
        ink: { DEFAULT: v('ink'), mid: v('ink-mid'), muted: v('ink-muted'), faint: v('ink-faint') },
        line: { DEFAULT: v('line'), soft: v('line-soft'), strong: v('line-strong') },
        field: v('field'),
        page: v('page'),
        app: v('app'),
        surface: v('surface'),
        ok: { DEFAULT: v('ok'), bg: v('ok-bg') },
        warn: { DEFAULT: v('warn'), bg: v('warn-bg'), soft: v('warn-soft'), line: v('warn-line') },
        bad: { DEFAULT: v('bad'), bg: v('bad-bg'), line: v('bad-line') },
      },
      // Menu panels: fade and slide down in 300ms, not slow and not abrupt.
      keyframes: {
        'menu-in': {
          from: { opacity: '0', transform: 'translateY(-10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'menu-in': 'menu-in 300ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
