/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#166534',
          secondary: '#22C55E',
          dark: '#14532D',
          light: '#DCFCE7',
          cream: '#FAFAF5',
          text: '#1F2937',
          muted: '#64748B',
          warning: '#F59E0B',
          danger: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(20, 83, 45, 0.06), 0 1px 2px -1px rgba(20, 83, 45, 0.04)',
        elevated: '0 10px 25px -5px rgba(20, 83, 45, 0.08), 0 4px 10px -4px rgba(20, 83, 45, 0.05)',
      },
    },
  },
  plugins: [],
};

