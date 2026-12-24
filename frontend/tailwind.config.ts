import type { Config } from 'tailwindcss';
// Palette taken from the reference site: sky-blue controls, red wordmark, pale-grey page.
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { brand: { DEFAULT: '#2f93d0', dark: '#1f6fa3', soft: '#e8f3fb' }, accent: { DEFAULT: '#d4202c', dark: '#a8141f' }, page: '#f3f5f7', ink: '#1f2933' },
    fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'] },
  } },
  plugins: [],
} satisfies Config;
