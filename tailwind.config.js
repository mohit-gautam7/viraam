/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0B0F14',
          900: '#121820',
          800: '#1B2430',
          700: '#293544',
          600: '#46566A',
          500: '#66788E',
          400: '#8494A7',
          300: '#AAB6C4',
          200: '#CFD7E0',
        },
        paper: {
          DEFAULT: '#F6F2E9',
          soft: '#FBF8F2',
          card: '#FFFDF8',
          deep: '#EDE6D8',
          line: '#E3DAC8',
        },
        rust: {
          50: '#FCF1E9',
          100: '#F8DFCE',
          200: '#F0BE9F',
          300: '#E89A70',
          400: '#DF7A45',
          500: '#D2622C',
          600: '#B44D1F',
          700: '#8F3B18',
        },
        teal: {
          50: '#EDF6F3',
          100: '#D4EAE4',
          200: '#A8D6CB',
          300: '#6DBBAA',
          400: '#379B88',
          500: '#167D6C',
          600: '#0E6457',
          700: '#0A4F45',
        },
        gain: '#16794F',
        loss: '#B53A2B',
        gold: '#B8892F',
      },
      fontFamily: {
        sans: ['InterVariable', 'Inter', 'system-ui', 'sans-serif'],
        display: ['ManropeVariable', 'Manrope', 'system-ui', 'sans-serif'],
        mono: ['JetBrainsMonoVariable', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(18,24,32,0.04), 0 8px 24px -12px rgba(18,24,32,0.12)',
        lift: '0 2px 4px rgba(18,24,32,0.05), 0 18px 40px -18px rgba(18,24,32,0.25)',
        glow: '0 0 0 1px rgba(210,98,44,0.18), 0 12px 40px -12px rgba(210,98,44,0.35)',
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
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        rise: 'rise 0.6s cubic-bezier(.2,.7,.2,1) both',
        fade: 'fade 0.5s ease both',
        pulseSoft: 'pulseSoft 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
