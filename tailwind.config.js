/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: 'rgb(var(--ink-950) / <alpha-value>)',
          900: 'rgb(var(--ink-900) / <alpha-value>)',
          800: 'rgb(var(--ink-800) / <alpha-value>)',
          700: 'rgb(var(--ink-700) / <alpha-value>)',
          600: 'rgb(var(--ink-600) / <alpha-value>)',
          500: 'rgb(var(--ink-500) / <alpha-value>)',
          400: 'rgb(var(--ink-400) / <alpha-value>)',
          300: 'rgb(var(--ink-300) / <alpha-value>)',
          200: 'rgb(var(--ink-200) / <alpha-value>)',
        },
        paper: {
          DEFAULT: 'rgb(var(--paper-DEFAULT) / <alpha-value>)',
          soft: 'rgb(var(--paper-soft) / <alpha-value>)',
          card: 'rgb(var(--paper-card) / <alpha-value>)',
          deep: 'rgb(var(--paper-deep) / <alpha-value>)',
          line: 'rgb(var(--paper-line) / <alpha-value>)',
        },
        rust: {
          50: 'rgb(var(--rust-50) / <alpha-value>)',
          100: 'rgb(var(--rust-100) / <alpha-value>)',
          200: 'rgb(var(--rust-200) / <alpha-value>)',
          300: 'rgb(var(--rust-300) / <alpha-value>)',
          400: 'rgb(var(--rust-400) / <alpha-value>)',
          500: 'rgb(var(--rust-500) / <alpha-value>)',
          600: 'rgb(var(--rust-600) / <alpha-value>)',
          700: 'rgb(var(--rust-700) / <alpha-value>)',
        },
        teal: {
          50: 'rgb(var(--teal-50) / <alpha-value>)',
          100: 'rgb(var(--teal-100) / <alpha-value>)',
          200: 'rgb(var(--teal-200) / <alpha-value>)',
          300: 'rgb(var(--teal-300) / <alpha-value>)',
          400: 'rgb(var(--teal-400) / <alpha-value>)',
          500: 'rgb(var(--teal-500) / <alpha-value>)',
          600: 'rgb(var(--teal-600) / <alpha-value>)',
          700: 'rgb(var(--teal-700) / <alpha-value>)',
        },
        'gain': 'rgb(var(--gain) / <alpha-value>)',
        'loss': 'rgb(var(--loss) / <alpha-value>)',
        'gold': 'rgb(var(--gold) / <alpha-value>)',
        'warn': 'rgb(var(--warn) / <alpha-value>)',
        'gain-soft': 'rgb(var(--gain-soft) / <alpha-value>)',
        'loss-soft': 'rgb(var(--loss-soft) / <alpha-value>)',
        'warn-soft': 'rgb(var(--warn-soft) / <alpha-value>)',
        'warn-line': 'rgb(var(--warn-line) / <alpha-value>)',
        'on-accent': 'rgb(var(--on-accent) / <alpha-value>)',
        'snow': 'rgb(var(--snow) / <alpha-value>)',
        'night': 'rgb(var(--night) / <alpha-value>)',
        'night-2': 'rgb(var(--night-2) / <alpha-value>)',
        'night-line': 'rgb(var(--night-line) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['InterVariable', 'Inter', 'system-ui', 'sans-serif'],
        display: ['ManropeVariable', 'Manrope', 'system-ui', 'sans-serif'],
        mono: ['JetBrainsMonoVariable', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(18,24,32,0.04), 0 8px 24px -12px rgba(18,24,32,0.12)',
        lift: '0 2px 4px rgba(18,24,32,0.05), 0 18px 40px -18px rgba(18,24,32,0.25)',
        glow: '0 0 0 1px rgb(var(--rust-500) / 0.25), 0 12px 40px -12px rgb(var(--rust-500) / 0.45)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      keyframes: {
        rise: {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        fade: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        breathe: {
          '0%, 100%': { transform: 'scale(0.75)' },
          '50%': { transform: 'scale(1.6)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        rise: 'rise 0.6s cubic-bezier(.2,.7,.2,1) both',
        fade: 'fade 0.5s ease both',
        pulseSoft: 'pulseSoft 3s ease-in-out infinite',
        breathe: 'breathe 8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
