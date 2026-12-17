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
        surface: '#f6f7fb',
      },
      fontFamily: {
        sans: ['Vazirmatn', 'Tahoma', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        toy: '0 10px 24px -10px rgb(79 70 229 / 0.35)',
        card: '0 2px 10px -2px rgb(15 23 42 / 0.08)',
        pop: '0 4px 0 0 rgb(79 70 229 / 0.9)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        'bounce-soft': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'pop-in': {
          from: { transform: 'scale(0.85)', opacity: '0' },
          to: { transform: 'scale(1)', opacity: '1' },
        },
        'star-burst': {
          '0%': { transform: 'scale(0.4) rotate(-20deg)', opacity: '0' },
          '60%': { transform: 'scale(1.2) rotate(5deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(0)', opacity: '1' },
        },
      },
      animation: {
        float: 'float 3s ease-in-out infinite',
        wiggle: 'wiggle 0.5s ease-in-out',
        'bounce-soft': 'bounce-soft 1.2s ease-in-out infinite',
        pop: 'pop-in 0.25s ease-out',
        'star-burst': 'star-burst 0.6s ease-out both',
      },
    },
  },
  plugins: [],
};
