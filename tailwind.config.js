/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#1A1A1A',
        paper: '#FAF8F3',
        navy: {
          DEFAULT: '#1B2A4A',
          light: '#2C406B',
          dark: '#11192C',
        },
        gold: {
          DEFAULT: '#C9A227',
          light: '#E0BE52',
        },
        slate: {
          DEFAULT: '#6B7280',
        },
      },
      fontFamily: {
        display: ['var(--font-fraunces)', 'serif'],
        body: ['var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
