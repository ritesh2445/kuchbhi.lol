import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: 'var(--bg-paper)',
        surface: 'var(--bg-surface)',
        'surface-2': 'var(--bg-surface-2)',
        ink: 'var(--fg-ink)',
        muted: 'var(--fg-muted)',
        border: 'var(--border-ink)',
        acid: '#C8FF00',
        coral: '#FF4D1F',
        violet: '#8B5CF6',
        sky: '#00D4FF',
        mango: '#FFB800',
        berry: '#FF2E93',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        logo: ['var(--font-logo)', 'var(--font-display)', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        sticker: '4px 4px 0px 0px var(--shadow-ink)',
        'sticker-sm': '2px 2px 0px 0px var(--shadow-ink)',
        'sticker-lg': '7px 7px 0px 0px var(--shadow-ink)',
        'sticker-acid': '4px 4px 0px 0px #C8FF00',
        'sticker-coral': '4px 4px 0px 0px #FF4D1F',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-2deg)' },
          '50%': { transform: 'rotate(2deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        marquee: 'marquee 28s linear infinite',
        wiggle: 'wiggle 0.35s ease-in-out infinite',
        float: 'float 4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
