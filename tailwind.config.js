export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        sky: { brand: '#2EAADC', deep: '#0369A1', soft: '#F0F9FF', tint: '#E0F2FE' },
        navy: { DEFAULT: '#1F1A6B', dark: '#14104D' },
        ink: { DEFAULT: '#101828', mid: '#344054', muted: '#475467' },
        line: '#E4E7EC',
        page: '#F4F8FC',
        app: '#F7F7FB',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
