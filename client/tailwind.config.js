/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        arena: {
          dark: '#0a0a0f',
          card: '#12121a',
          border: '#1e1e2e',
        },
        defender: {
          DEFAULT: '#ef4444',
          light: '#fca5a5',
        },
        attacker: {
          DEFAULT: '#3b82f6',
          light: '#93c5fd',
        },
      },
    },
  },
  plugins: [],
};
