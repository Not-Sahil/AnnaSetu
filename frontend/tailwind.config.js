/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#214E36',
          hover: '#183B28',
          sage: '#E8EEE5',
          bg: '#F7F7F2',
          surface: '#FFFFFF',
          text: '#202822',
          muted: '#647067',
          border: '#DFE5DE',
          warning: '#B45309',
          danger: '#B42318',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(32, 40, 34, 0.04)',
        elevated: '0 4px 12px -2px rgba(32, 40, 34, 0.08), 0 1px 3px 0 rgba(32, 40, 34, 0.04)',
      },
    },
  },
  plugins: [],
};
