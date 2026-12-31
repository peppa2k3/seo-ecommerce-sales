import type { Config } from 'tailwindcss';
// High-contrast B2B storefront palette.
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { brand: { DEFAULT: '#075aa3', dark: '#083c70', soft: '#e8f2fc' }, accent: { DEFAULT: '#b91c2f', dark: '#8c1322' }, page: '#eef2f6', ink: '#162438' },
    fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'] },
  } },
  plugins: [],
} satisfies Config;
