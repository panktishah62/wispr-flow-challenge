import type { Config } from 'tailwindcss';

const INDIC_SANS = [
  'Noto Sans Devanagari',
  'Noto Sans Bengali',
  'Noto Sans Tamil',
  'Noto Sans Telugu',
  'Noto Sans Kannada',
  'Noto Sans Malayalam',
  'Noto Sans Gujarati',
  'Noto Sans Gurmukhi',
  'Noto Sans Oriya',
];

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        kk: {
          bg: '#f3f1eb',
          warm: '#ebe8e0',
          surface: '#ffffff',
          surface2: '#f7f5f0',
          bubble: '#fdfdfb',
          avatar: '#ede8dc',
          ink: '#2c2c2a',
          ink2: '#6b6b64',
          ink4: '#8a887e',
          strong: '#1a1a1a',
          meta: '#57534e',
          on: '#fdfdfd',
          line: '#e8e6de',
          line2: '#d3d1c7',
          green: '#1d9e75',
          greenLt: '#e1f5ee',
          greenDk: '#0f6e56',
          amber: '#c9880b',
          amberLt: '#fef5e0',
          red: '#d94545',
          redLt: '#fdecec',
        },
      },
      fontFamily: {
        sans: ['"42dot Sans"', ...INDIC_SANS, 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"DM Serif Display"', '"Noto Serif Devanagari"', ...INDIC_SANS, 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 6px rgba(0,0,0,0.024)',
        float: '0 4px 20px rgba(0,0,0,0.04)',
        listen: '0 0 0 4px #1d9e75, 0 0 0 14px #e1f5ee',
      },
      keyframes: {
        ring: {
          '0%': { transform: 'scale(1)', opacity: '0.7' },
          '100%': { transform: 'scale(1.45)', opacity: '0' },
        },
        wave: {
          '0%, 100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1)' },
        },
        dot: {
          '0%, 100%': { opacity: '0.3' },
          '50%': { opacity: '1' },
        },
        slideup: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
      },
      animation: {
        ring: 'ring 1.2s ease-out infinite',
        wave: 'wave 0.9s ease-in-out infinite',
        dot: 'dot 1.2s ease-in-out infinite',
        slideup: 'slideup 0.2s ease-out',
      },
    },
  },
  plugins: [],
} satisfies Config;
