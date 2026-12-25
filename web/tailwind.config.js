// Mirrors docs/DESIGN.md section 4. Change the design doc first, then this file.
const category = (name) => ({
  DEFAULT: `var(--pt-${name})`,
  tint: `var(--pt-${name}-tint)`,
  'tint-strong': `var(--pt-${name}-tint-strong)`,
});

/** @type {import("tailwindcss").Config} */
const config = {
  content: ['./{app,components,lib}/**/*.{ts,tsx,mdx}', './mdx-components.tsx'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      page: 'var(--pt-page)',
      surface: 'var(--pt-surface)',
      sunken: 'var(--pt-sunken)',
      line: 'var(--pt-line)',
      control: 'var(--pt-control)',
      ink: { DEFAULT: 'var(--pt-ink)', muted: 'var(--pt-ink-muted)' },
      primary: {
        DEFAULT: 'var(--pt-primary)',
        hover: 'var(--pt-primary-hover)',
        active: 'var(--pt-primary-active)',
        wash: 'var(--pt-primary-wash)',
        tint: 'var(--pt-primary-tint)',
        'tint-strong': 'var(--pt-primary-tint-strong)',
        halo: 'var(--pt-primary-halo)',
      },
      marker: 'var(--pt-marker)',
      disabled: {
        DEFAULT: 'var(--pt-disabled)',
        line: 'var(--pt-disabled-line)',
        ink: 'var(--pt-disabled-ink)',
      },
      success: { DEFAULT: 'var(--pt-success)', tint: 'var(--pt-success-tint)' },
      warning: { DEFAULT: 'var(--pt-warning)', tint: 'var(--pt-warning-tint)' },
      error: {
        DEFAULT: 'var(--pt-error)',
        tint: 'var(--pt-error-tint)',
        wash: 'var(--pt-error-wash)',
      },
      pdf: category('pdf'),
      image: category('image'),
      convert: category('convert'),
      ai: category('ai'),
      drag: 'var(--pt-drag)',
      footer: {
        DEFAULT: 'var(--pt-footer)',
        muted: 'var(--pt-footer-muted)',
        line: 'var(--pt-footer-line)',
      },
      scrim: 'var(--pt-scrim)',
      on: {
        primary: 'var(--pt-on-primary)',
        marker: 'var(--pt-on-marker)',
        status: 'var(--pt-on-status)',
        category: 'var(--pt-on-category)',
        drag: 'var(--pt-on-drag)',
        footer: 'var(--pt-on-footer)',
      },
    },
    fontFamily: {
      heading: ['"Archivo Variable"', 'Archivo', 'Arial', 'sans-serif'],
      sans: ['"IBM Plex Sans Variable"', '"IBM Plex Sans"', 'Arial', 'sans-serif'],
    },
    fontSize: {
      display: ['4.5rem', { lineHeight: '4.625rem', letterSpacing: '-0.025em' }],
      h1: ['3.25rem', { lineHeight: '3.5rem', letterSpacing: '-0.025em' }],
      h2: ['2.25rem', { lineHeight: '2.625rem', letterSpacing: '-0.025em' }],
      h3: ['1.625rem', { lineHeight: '2rem', letterSpacing: '-0.025em' }],
      title: ['1.5rem', { lineHeight: '1.875rem', letterSpacing: '-0.025em' }],
      h4: ['1.25rem', { lineHeight: '1.625rem', letterSpacing: '-0.025em' }],
      'body-lg': ['1.125rem', { lineHeight: '1.75rem' }],
      body: ['1rem', { lineHeight: '1.5rem' }],
      label: ['0.9375rem', { lineHeight: '1.375rem' }],
      small: ['0.875rem', { lineHeight: '1.25rem' }],
      caption: ['0.75rem', { lineHeight: '1rem' }],
    },
    borderRadius: { none: '0', sm: '2px', DEFAULT: '2px', md: '3px', lg: '4px' },
    boxShadow: {
      none: 'none',
      overlay: 'var(--pt-shadow-overlay)',
      drag: 'var(--pt-shadow-drag)',
    },
    extend: {
      maxWidth: { page: '90rem' },
      minHeight: { touch: '2.75rem' },
    },
  },
  plugins: [],
};

export default config;
