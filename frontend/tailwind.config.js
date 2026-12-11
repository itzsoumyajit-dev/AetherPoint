/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        canvas: '#E9E7E3',
        ivory: '#FDFCF9',
        stone: '#F3F1EC',
        charcoal: '#191919',
        heading: '#202020',
        muted: '#77736F',
        hairline: '#DAD6D0',
        burgundy: {
          DEFAULT: '#9F202B',
          hover: '#841922',
          wine: '#C45B64',
          tint: '#F8ECEE',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(32, 32, 32, 0.06), 0 8px 24px -6px rgba(32, 32, 32, 0.08)',
        'card-hover': '0 4px 12px rgba(32, 32, 32, 0.08), 0 16px 32px -8px rgba(32, 32, 32, 0.12)',
        modal: '0 24px 56px -12px rgba(25, 25, 25, 0.28)',
      },
    },
  },
  plugins: [],
};
