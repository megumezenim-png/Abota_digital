/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f4ecd8',
          100: '#e8dcc0',
          200: '#d9c9a3',
          300: '#b8a878',
          400: '#8a7f68',
          500: '#4d4a40',
          600: '#1a1a1a',
          700: '#111111',
          800: '#0d0d0d',
          900: '#080808'
        },
        accent: {
          DEFAULT: '#3BE38B',
          400: '#5eeaa0',
          500: '#3BE38B',
          600: '#2fc076',
          700: '#279a5e'
        },
        parchment: {
          DEFAULT: '#f4ecd8',
          50: '#faf6ec',
          100: '#f4ecd8',
          200: '#e8dcc0',
          300: '#d9c9a3'
        }
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    }
  },
  plugins: []
};
