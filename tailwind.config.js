/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './js/**/*.js'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F6F2FF',
          100: '#EDE5FF',
          200: '#DDD0FF',
          300: '#C4ABFF',
          400: '#A77BFF',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
          950: '#35126E',
        },
        ink: {
          900: '#20112F',
          800: '#2F1E42',
          700: '#453354',
          600: '#5E4C6E',
          500: '#746584',
          400: '#92869F',
          300: '#B6ADBF',
        },
        canvas: '#F8F5FF',
        success: {
          50: '#ECFDF3',
          100: '#D1FADF',
          500: '#16A34A',
          600: '#15803D',
          700: '#166534',
        },
        danger: {
          50: '#FEF2F2',
          100: '#FEE2E2',
          500: '#EF4444',
          600: '#DC2626',
          700: '#B91C1C',
        },
        warning: {
          50: '#FFFBEB',
          100: '#FEF3C7',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(32, 17, 47, 0.04), 0 14px 34px -24px rgba(91, 33, 182, 0.28)',
        soft: '0 8px 24px -18px rgba(91, 33, 182, 0.35)',
        float: '0 -14px 38px -22px rgba(76, 29, 149, 0.35)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
