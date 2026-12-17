/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#4f46e5', dark: '#4338ca', light: '#818cf8', soft: '#eef2ff' },
        accent: { DEFAULT: '#f59e0b', soft: '#fffbeb' },
        success: '#16a34a',
        danger: '#dc2626',
        surface: '#f8fafc',
      },
      fontFamily: {
        sans: ['Vazirmatn', 'Tahoma', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
