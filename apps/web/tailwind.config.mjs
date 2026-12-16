/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: [
    "./src/**/*.{astro,html,js,jsx,ts,tsx}"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Tokens "Slate & Signal": los valores viven en src/styles/global.css (claro y oscuro)
        canvas: token('canvas'),
        surface: token('surface'),
        side: token('side'),
        raised: token('raised'),
        line: token('line'),
        'line-strong': token('line-strong'),
        ink: token('ink'),
        'ink-2': token('ink-2'),
        muted: token('muted'),
        accent: token('accent'),
        'accent-hover': token('accent-hover'),
        'on-accent': token('on-accent'),
        'accent-soft': token('accent-soft'),
        'accent-ink': token('accent-ink'),
        signal: token('signal'),
        danger: token('danger'),
        'on-danger': token('on-danger'),
        warn: token('warn'),
        success: token('success'),
        bar: token('bar'),
        grid: token('grid')
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      }
    },
  },
  plugins: [],
}
