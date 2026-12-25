/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: { colors: { indigo: { ...require('tailwindcss/colors').violet, 500: '#5134ca', 600: '#6546e8', 700: '#593bd1' }, slate: { 50: '#f7f8fc', 950: '#191935' } } },
  },
  plugins: [],
}
