/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        brand: { DEFAULT: '#0F766E', dark: '#115E59', light: '#CCFBF1', 50: '#F0FDFA' },
        st: { paid: '#16A34A', partial: '#D97706', unpaid: '#DC2626', vacant: '#94A3B8', awaiting: '#2563EB' },
        page: '#F8FAFC',
      },
    },
  },
  plugins: [],
};
