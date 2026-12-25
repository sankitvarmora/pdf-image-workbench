# Papertuck design system

Papertuck is a privacy-first website of PDF and image tools. This file is the source of truth for its interface. The visual direction is called **Bench**: precise, fast and calm, with square corners, thin lines, strong color blocks and search up front.

Contents: [1 How to use this file](#1-how-to-use-this-file) · [2 Principles](#2-principles) · [3 Color tokens](#3-color-tokens) · [4 Tailwind config](#4-tailwind-config) · [5 Fonts and type](#5-fonts-and-type) · [6 Spacing and layout](#6-spacing-and-layout) · [7 Radius, borders, shadow](#7-radius-borders-and-shadow) · [8 Icons](#8-icons) · [9 Shared state rules](#9-shared-state-rules) · [10 Components](#10-components) · [11 Tool catalog](#11-tool-catalog) · [12 Writing](#12-writing) · [13 Open decisions](#13-open-decisions) · [14 Checklist](#14-checklist)

## 1. How to use this file

- Use the tokens here. Do not add hex values, font sizes, radii or shadows inside components.
- Build each component once, with every state listed for it, then reuse it.
- Support light and dark from the start. Tokens switch by themselves, so `dark:` classes should be rare.
- Do not fill in anything from [Open decisions](#13-open-decisions) with a guess. Keep the placeholder and ask.
- The site is free, with no accounts, plans or payments. Some images in `docs/designs/` are older than that decision. Ignore `pricing.png`, `login.png` and `dashboard.png`, and any "Pricing", "Sign in" or Pro part of the others.
- No framework is assumed. Code samples use React where a sample is needed.

## 2. Principles

1. **The tool comes first.** Every page leads with the file or the search box. No ads, pop-ups or decoration that competes with them.
2. **Lines before shadows.** Separate things with 1px borders. Only floating layers get a shadow.
3. **Color carries meaning.** Cobalt means action. Category colors say which kind of tool. Marker yellow-green highlights one thing per view.
4. **Never color alone.** Every status and category also has an icon and a word.
5. **Say what happens to the file.** Processing, saving and failure states are always explained in plain words.

## 3. Color tokens

Put this in your global stylesheet, for example `styles/tokens.css`.

```css
:root {
  color-scheme: light;

  /* Surfaces */
  --pt-page: #F5F6F8;
  --pt-surface: #FFFFFF;
  --pt-sunken: #EAECF0;

  /* Lines */
  --pt-line: #D5D9E0;            /* decorative borders and dividers */
  --pt-control: #828A9A;         /* borders of inputs and secondary buttons */

  /* Text */
  --pt-ink: #0D1017;
  --pt-ink-muted: #454C5B;

  /* Primary: cobalt */
  --pt-primary: #1A35E0;
  --pt-primary-hover: #1227B0;
  --pt-primary-active: #0B1A7D;
  --pt-on-primary: #FFFFFF;
  --pt-primary-wash: #F4F5FD;    /* drop zone hover */
  --pt-primary-tint: #EAEDFC;    /* ghost hover, selected option */
  --pt-primary-tint-strong: #D1D7F9; /* ghost active, slider hover halo */
  --pt-primary-halo: #B6BEF5;    /* slider active halo */

  /* Secondary: marker */
  --pt-marker: #DDF45B;
  --pt-on-marker: #0D1017;

  /* Disabled */
  --pt-disabled: #EAECF0;
  --pt-disabled-line: #B1B7C3;
  --pt-disabled-ink: #5D6576;

  /* Status */
  --pt-success: #1D7A34;
  --pt-success-tint: #E8F2EB;
  --pt-warning: #806000;
  --pt-warning-tint: #F2EFE6;
  --pt-error: #C41A1A;
  --pt-error-tint: #F9E8E8;
  --pt-error-wash: #FBF1F1;      /* drop zone error */
  --pt-on-status: #FFFFFF;

  /* Tool categories */
  --pt-pdf: #B8145A;
  --pt-pdf-tint: #F9ECF2;
  --pt-pdf-tint-strong: #F1D0DE;
  --pt-image: #08716C;
  --pt-image-tint: #EBF4F3;
  --pt-image-tint-strong: #CEE3E2;
  --pt-convert: #A8470A;
  --pt-convert-tint: #F8F0EB;
  --pt-convert-tint-strong: #EEDACE;
  --pt-ai: #6A1FC7;
  --pt-ai-tint: #F3EDFB;
  --pt-ai-tint-strong: #E1D2F4;
  --pt-on-category: #FFFFFF;

  /* The same in both modes */
  --pt-drag: #1A35E0;            /* drop zone while dragging */
  --pt-on-drag: #FFFFFF;
  --pt-footer: #0D1017;
  --pt-on-footer: #FFFFFF;
  --pt-footer-muted: #B1B7C3;
  --pt-footer-line: #454C5B;

  /* Layers */
  --pt-scrim: rgba(13, 16, 23, 0.62);
  --pt-shadow-overlay: 0 0 0 1px #0D1017, 0 16px 40px rgba(13, 16, 23, 0.16);
  --pt-shadow-drag: 0 0 0 1px #1A35E0, 0 16px 40px rgba(13, 16, 23, 0.16);
}

:root[data-theme="dark"] {
  color-scheme: dark;

  --pt-page: #0D1017;
  --pt-surface: #1A1E28;
  --pt-sunken: #2E3441;

  --pt-line: #454C5B;
  --pt-control: #828A9A;

  --pt-ink: #F5F6F8;
  --pt-ink-muted: #B1B7C3;

  --pt-primary: #9AABFF;
  --pt-primary-hover: #BAC5FF;
  --pt-primary-active: #7F92F7;
  --pt-on-primary: #0D1017;
  --pt-primary-wash: #202533;
  --pt-primary-tint: #31374F;
  --pt-primary-tint-strong: #39405C;
  --pt-primary-halo: #434B6D;

  --pt-disabled: #2E3441;
  --pt-disabled-line: #5D6576;
  --pt-disabled-ink: #A0A7B5;

  --pt-success: #73D68A;
  --pt-success-tint: #283B38;
  --pt-warning: #EBCB4B;
  --pt-warning-tint: #3B3A2E;
  --pt-error: #FF9A94;
  --pt-error-tint: #3F3239;
  --pt-error-wash: #28252E;
  --pt-on-status: #0D1017;

  --pt-pdf: #FF8AB9;
  --pt-pdf-tint: #2C2734;
  --pt-pdf-tint-strong: #483445;
  --pt-image: #54D3C8;
  --pt-image-tint: #1F2C35;
  --pt-image-tint-strong: #264248;
  --pt-convert: #FFAC75;
  --pt-convert-tint: #2C292E;
  --pt-convert-tint-strong: #483A37;
  --pt-ai: #C6A1FF;
  --pt-ai-tint: #282839;
  --pt-ai-tint-strong: #3C3853;
  --pt-on-category: #0D1017;

  --pt-scrim: rgba(0, 0, 0, 0.62);
  --pt-shadow-overlay: 0 0 0 1px #5D6576, 0 16px 40px rgba(0, 0, 0, 0.5);
  --pt-shadow-drag: 0 0 0 1px #9AABFF, 0 16px 40px rgba(0, 0, 0, 0.5);
}
```

### Neutral scale

The tokens above are drawn from this scale. Use the tokens in components, not these values.

| 0 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|
| `#FFFFFF` | `#F5F6F8` | `#EAECF0` | `#D5D9E0` | `#B1B7C3` | `#828A9A` | `#5D6576` | `#454C5B` | `#2E3441` | `#1A1E28` | `#0D1017` |

### Color rules

- Text on a filled color uses its `on-` token. In dark mode fills are light, so that text is dark. Never hard-code white.
- `marker` is a background only. It is never text or an icon on a light surface. The one exception is the icon on the cobalt drag-over drop zone.
- `line` is too faint to mark a control. Anything people type in or press uses `control`.
- Category colors never signal status, and status colors never signal a category.

### Theme switching

Follow the device setting until the person chooses. Run this inline in `<head>`, before the stylesheets, so the page never flashes the wrong theme:

```html
<script>
  (function () {
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (e) {}
    var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  })();
</script>
```

The navbar button sets `data-theme` on `<html>` and saves `theme` as `light` or `dark`.

## 4. Tailwind config

`colors`, `borderRadius`, `boxShadow`, `fontFamily` and `fontSize` replace Tailwind's defaults on purpose, so off-system classes such as `bg-blue-500` and `rounded-xl` do not exist.

```js
// tailwind.config.js
const category = (name) => ({
  DEFAULT: `var(--pt-${name})`,
  tint: `var(--pt-${name}-tint)`,
  'tint-strong': `var(--pt-${name}-tint-strong)`,
});

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './{app,components,pages,src}/**/*.{html,js,jsx,ts,tsx,mdx}'],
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
```

**Tailwind 4** (use this for a new project). Load the same config from the stylesheet:

```css
@import "tailwindcss";
@config "../tailwind.config.js";
@import "./tokens.css";
```

Adjust the config path to your folders, and keep every `@import` above any other CSS rule.

**Tailwind 3** needs 3.4.1 or later. Use the usual `@tailwind base; @tailwind components; @tailwind utilities;` lines and import `tokens.css`.

- Do not use opacity modifiers on these colors, such as `bg-primary/50`. In Tailwind 3 they do not work with these variables, and every tint you need already has a token.
- Write class names in full. Tailwind cannot find names built from pieces, such as `` `bg-${category}` ``. Use a lookup object instead:

```js
export const categoryClasses = {
  pdf: { fill: 'bg-pdf', text: 'text-pdf', hover: 'hover:bg-pdf-tint hover:border-pdf', active: 'active:bg-pdf-tint-strong' },
  image: { fill: 'bg-image', text: 'text-image', hover: 'hover:bg-image-tint hover:border-image', active: 'active:bg-image-tint-strong' },
  convert: { fill: 'bg-convert', text: 'text-convert', hover: 'hover:bg-convert-tint hover:border-convert', active: 'active:bg-convert-tint-strong' },
  ai: { fill: 'bg-ai', text: 'text-ai', hover: 'hover:bg-ai-tint hover:border-ai', active: 'active:bg-ai-tint-strong' },
};
```

## 5. Fonts and type

| Role | Font | Weight | Other settings |
|---|---|---|---|
| Headings | Archivo, expanded | 650 | `font-stretch: 120%`, letter spacing `-0.025em` |
| Body, labels, buttons | IBM Plex Sans | 400, 500, 600 | Normal width and spacing |

**Host the fonts yourself.** Loading them from Google Fonts sends every visitor's IP address to Google, which works against the privacy promise.

```bash
npm install @fontsource-variable/archivo @fontsource-variable/ibm-plex-sans
```

Import both once in the app's entry file. Archivo must use `wdth.css`, because the default file has no width axis and headings would not expand:

```js
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/ibm-plex-sans';
```

Base styles:

```css
@layer base {
  body {
    background: var(--pt-page);
    color: var(--pt-ink);
    font-family: "IBM Plex Sans Variable", "IBM Plex Sans", Arial, sans-serif;
    font-size: 1rem;
    line-height: 1.5;
  }
  h1, h2, h3, h4, .heading {
    font-family: "Archivo Variable", Archivo, Arial, sans-serif;
    font-weight: 650;
    font-stretch: 120%;
    letter-spacing: -0.025em;
    text-wrap: balance;
  }
}
```

Use `.heading` for large text that is not a heading in the page outline, such as a price or "75% smaller".

### Hindi

Hindi pages keep the same fonts for Latin letters and digits. Devanagari letters use IBM Plex Sans Devanagari: 400 for text, 600 for labels and buttons, 700 for headings. Install `@fontsource/ibm-plex-sans-devanagari` and import it only in the Hindi layout, because it adds about 230 KB.

Headings in Hindi have no negative letter spacing, because it pushes the joined letters into each other. The size scale is the same.

### Size scale

| Class | Size / line height (px) | Use |
|---|---|---|
| `text-display` | 72 / 74 | Homepage headline on desktop |
| `text-h1` | 52 / 56 | Page title |
| `text-h2` | 36 / 42 | Section title, price, main result |
| `text-h3` | 26 / 32 | Drop zone title |
| `text-title` | 24 / 30 | Modal and progress titles |
| `text-h4` | 20 / 26 | Tool card name, mega menu column title |
| `text-body-lg` | 18 / 28 | Intro text, large button |
| `text-body` | 16 / 24 | Body, inputs, buttons, menu links |
| `text-label` | 15 / 22 | Field labels, card descriptions, small button |
| `text-small` | 14 / 20 | Help text, errors, file details |
| `text-caption` | 12 / 16 | Rare, short notes only |

Inputs stay at 16px or more, because iPhones zoom the page when a smaller field is focused. Below 768px, use `text-h2` for the homepage headline and page titles.

> The design canvas has small differences: its foundations board lists body as 15px and small as 13px, and a few component titles are 2px off this scale. This table wins.

## 6. Spacing and layout

Everything sits on a 4px base. Tailwind's default spacing already matches, so the config does not change it.

| px | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 | 96 |
|---|---|---|---|---|---|---|---|---|---|
| Tailwind | `1` | `2` | `3` | `4` | `6` | `8` | `12` | `16` | `24` |

| Use | Value |
|---|---|
| Icon to text | 8–12px |
| Label to field to help text | 8px |
| Between buttons in a group | 12px |
| Tools grid gap | 20px |
| Card padding | 24px, or 28px for progress |
| Drop zone padding | 36px, or 24px below 768px |
| Between groups on a page | 48–64px |
| Between large sections | 96px, or 64px below 768px |

20, 28 and 36px (`5`, `7`, `9`) are allowed only where this file names them.

**Layout defaults.** The canvas shows desktop plus a phone menu, so treat these as sensible defaults for the rest:

- Content is at most 1440px wide (`max-w-page`), with 64px side padding on desktop, 32px from 768px and 20px on phones.
- Tools grid: 4 columns from 1280px, 3 from 1024px, 2 from 640px, then 1.
- The full navbar shows from 1024px. Below that, use the phone menu.
- Nothing scrolls sideways at 320px wide.

## 7. Radius, borders and shadow

| Token | Value | Use |
|---|---|---|
| `rounded-none` | 0 | Table-like grids, mega menu, navbar |
| `rounded-sm` | 2px | Buttons, inputs, toggles, icon tiles |
| `rounded-md` | 3px | Cards, dropdown menus, toasts, thumbnails |
| `rounded-lg` | 4px | Drop zone, modals |

There are no pills or circles. Spinners are the only round element.

| Layer | Treatment |
|---|---|
| Resting card | 1px `line` border, no shadow |
| Hovered or selected card | 2px border in the state color |
| Floating (dropdown, mega menu, toast, modal) | `shadow-overlay`, which includes its own 1px outline, so add no border |
| Dragged thumbnail | `shadow-drag` |

When a border grows from 1px to 2px, add the second pixel with `box-shadow: inset 0 0 0 1px <color>` so nothing shifts.

## 8. Icons

Use [Lucide](https://lucide.dev) (`lucide-react` in React). No emoji and no second icon set.

```css
.lucide {
  stroke-width: 1.5;
  stroke-linecap: square;
  stroke-linejoin: miter;
  flex: none;
}
```

| Size | Use |
|---|---|
| 16px | Inside error messages and tabs |
| 20px | Buttons, menus, inputs |
| 24–28px | Tool tiles, file rows |
| 52px | Drop zone, with 1.25 stroke |

- Checkmarks use a stroke of 2 so they read at small sizes.
- Icons beside text are decorative: `aria-hidden="true"`. Icon-only buttons need an `aria-label` that names the action and its target, such as "Remove Page 3".
- The spinner is a 2.5-stroke ring at 30% opacity with a solid quarter arc, turning once a second.

## 9. Shared state rules

These apply to every component. Section 10 lists only what differs.

| State | Rule |
|---|---|
| Default | As described for each component |
| Hover | Darker fill or stronger border. In dark mode, primary fills get lighter. Only apply it under `@media (hover: hover)` |
| Active | One step beyond hover. For inputs it means focused. For tabs, menus and plans it means open or selected |
| Focus | `:focus-visible` shows a 3px `primary` outline with a 3px offset. Inputs use a 2px `primary` border instead |
| Disabled | `disabled` fill, `disabled-ink` text, `disabled-line` border. Use the real `disabled` attribute and say why nearby |
| Loading | Spinner plus a word for what is happening. Set `aria-busy="true"` and ignore further presses. Keep the control in place |
| Error | `error` color, an icon, and a message that says how to fix it |

- Touch targets are at least 44 × 44px, even when the visible part is smaller.
- Color and border transitions take 120ms. Nothing bounces.
- With `prefers-reduced-motion: reduce`, stop the spinner and all movement. The loading text still explains the state.
- Announce results through `role="status"`, and failures through `role="alert"`.

## 10. Components

### Button

Sizes: large 56px (`text-body-lg`, 28px side padding), medium 48px (`text-body`, 20px), small 44px (`text-label`, 16px). Weight 600, `rounded-sm`, 20px icon with a 10px gap, never wraps.

| State | Primary | Secondary | Ghost |
|---|---|---|---|
| Default | `primary` fill, `on-primary` text | Clear fill, `ink` text, `control` border | Clear fill, `primary` text |
| Hover | `primary-hover` fill | `sunken` fill, `ink` border | `primary-tint` fill |
| Active | `primary-active` fill | `line` fill, `ink` border | `primary-tint-strong` fill |
| Disabled | `disabled` fill, `disabled-line` border | Clear fill, `line` border | `disabled-ink` text only |
| Loading | Default look, spinner, "Compressing" | Same | Same |
| Error | `error` fill, `on-status` text, retry icon, "Try again" | `error` text and border | `error` text |

- One primary button per view or card.
- Labels are a verb plus its object: "Compress PDF", not "Submit".
- Destructive buttons use the primary shape with an `error` fill, only inside a confirmation modal.
- Icon-only buttons are 44 × 44px with a `sunken` hover fill.

### Input

Label above, 48px field, help text below, 8px apart. Field: `surface` fill, 1px `control` border, `rounded-sm`, 14px side padding, `text-body`.

| State | Rule |
|---|---|
| Hover | `ink` border |
| Active | 2px `primary` border |
| Disabled | `disabled` fill, `line` border. Help text says what unlocks it |
| Loading | Spinner at the right end. Help text says what is being checked |
| Error | 2px `error` border, and the help text becomes a 600-weight `error` message with a `circle-x` icon |

- Always show a real `<label>`. A placeholder is not a label.
- Link help and error text with `aria-describedby`, and set `aria-invalid="true"` on error.
- Check on blur or submit, not on every key press.

### Dropdown

The trigger looks and behaves like an input, with a `chevron-down` that becomes `chevron-up` when open. The menu opens 8px below, with `surface` fill, `rounded-md` and `shadow-overlay`.

- Options are at least 44px tall. The hovered option has a `sunken` fill. The selected one has a `primary-tint` fill, 600 weight and a `check`.
- Arrow keys move, Enter selects, Escape closes and returns focus to the trigger.
- Loading shows "Loading sizes" with a spinner in the trigger. Error reads "Choose a page size."
- Use an accessible listbox or select primitive rather than building one from scratch.

### Slider

Label on the left, live value on the right. 4px track in `line`, filled part in `primary`, and a 16 × 24px thumb with 2px corners. The touch area is 44px tall.

| State | Rule |
|---|---|
| Hover | `primary-hover` fill, 6px `primary-tint-strong` halo |
| Active | `primary-active` fill, 9px `primary-halo` halo. In dark mode keep the `primary-hover` fill |
| Disabled | `control` fill and thumb, `disabled-ink` text |
| Loading | Spinner next to the label, "Updating preview". The slider stays usable |
| Error | `error` fill, thumb and value, plus a message such as "Text may be hard to read." |

Build it on a native `<input type="range">` so keys and screen readers work.

### Toggle

60 × 32px track inside a 44px tall target, 24px square thumb, 3px inner padding, `rounded-sm`.

| State | Off | On |
|---|---|---|
| Default | `surface` track, `control` border and thumb | `primary` track, `on-primary` thumb with a `primary` check |
| Hover | `sunken` track, `ink` border | `primary-hover` track |
| Active | `line` track, thumb stretches to 30px | `primary-active` track, thumb stretches to 30px |
| Disabled | `disabled` track, `line` border | `control` track |
| Loading | Spinner in the thumb | Spinner in the thumb |
| Error | `error` border | `error` track |

Use `<button role="switch" aria-checked>`. The change applies at once. If saving fails, return to the earlier value and show "Not saved. Try again."

### Tabs

48px tall, 20px side padding, 600 weight, on a 1px `line` base.

| State | Rule |
|---|---|
| Default | `ink-muted` text |
| Hover | `ink` text, `sunken` fill, 3px `control` underline |
| Active | `ink` text, 3px `primary` underline |
| Disabled | `disabled-ink` text |
| Loading | 16px spinner before the label |
| Error | `circle-x` before the label, `error` text and underline |

Use `tablist`, `tab` and `tabpanel` roles with arrow key movement. On phones the row scrolls sideways inside its own box.

### Editor

For tools that work on one file by hand: Organize, Sign and Edit PDF, Crop and Edit image. Once a file is open it takes the place of the tool's title and files.

- **Bar:** the category color, with the tool's icon and name, the file name, and buttons to open another file, undo and redo.
- **Tools:** a row on `surface`, at the top while the page scrolls. Each is an icon over its name, at least 72 × 56px. The chosen one has a `primary` fill.
- **From 1024px:** pages on the left (172px), the work on `sunken` in the middle, settings on the right (296px). Below that they stack, the row of tools scrolls sideways, and the pages list is left out.
- **Main button:** "Download PDF" at the end of the row of tools. Below 1024px it sticks to the bottom. One press makes the file and saves it, and "Keep editing" goes back with everything as it was.
- **Chosen item on a page:** a 2px `drag` frame, never under 48px, with four 12px corners that are 44px to press. Copy and Delete float beside it.
- Everything can be done with keys: a tool chosen with a key puts its item in the middle of the page, the arrow keys move or resize it, and Delete removes it.

### Swatches

Colors of ink, 32px in a 44px target, each with its name for screen readers. The chosen one has a 3px `primary` frame. They are part of the file, so they stay the same in dark mode.

### Tool card

The whole card is one link. 24px padding, `surface` fill, 1px `line` border, `rounded-md`. From top to bottom: a 52px category tile with a 26px `on-category` icon, a 20px gap, the name in `text-h4`, then a one-line description in `text-label` and `ink-muted`.

| State | Rule |
|---|---|
| Hover | 2px category border, category `tint` fill, `arrow-right` at the top right |
| Active | As hover, with the `tint-strong` fill |
| Disabled | `disabled` fill, `control` tile, "This browser can't run it" |
| Loading | Category-colored spinner at the top right, "Opening the tool" |
| Error | 2px `error` border, `rotate-cw` at the top right, "Didn't open. Try again" |

Descriptions stay under about 34 characters so they fit on one line. State messages replace the description, so the card never changes height.

### File drop zone

At least 320px tall, 36px padding, 2px border, `rounded-lg`, content aligned left. 52px icon, title in `text-h3`, one line of help in `ink-muted` (`ink` in the error state), then a button.

| State | Fill and border | Content |
|---|---|---|
| Empty | `surface`, dashed `control` | `file-up`, "Drop PDFs or images here", accepted types, "Choose files" |
| Hover | `primary-wash`, dashed `primary` | Same, with the button in its hover state |
| Drag over | `drag`, solid `marker` | `file-down` in `marker`, "Let go to add 3 files", `on-drag` text, no button |
| Disabled | `disabled`, dashed `line` | `lock`, "Finish this file first", and why |
| Uploading | `surface`, solid `line` | "Adding 3 files", one row per file, "Cancel all" |
| Error | `error-wash`, solid `error` | `file-x`, names the file, how to fix it, "Choose another" and "Dismiss" |

- Each uploading row has a type icon, file name, percentage, 8px bar and cancel button. A finished row turns `success` and says "Added".
- Say "Adding", never "Uploading", unless a file really leaves the device.
- The button opens a real file input, so dropping is never the only way.
- If some files work and some do not, keep the good ones and list the rest.
- Handle `dragenter` and `dragleave` with a counter, or the state flickers over child elements.

### File thumbnail

`surface` card, 1px `line` border, `rounded-md`. Top row: drag handle (`grip-vertical`) on the left and remove (`x`) on the right, both 44px. Then a 150px preview with a 1px `disabled-line` outline, a divider, the name in `text-label` at 600, and details in `text-small`.

| State | Rule |
|---|---|
| Hover | `ink` border and darker controls. Hovering remove turns it `error` on `sunken` |
| Dragging | `shadow-drag`, tilted -3°, handle in `primary` on `line`, "Moving" |
| Disabled | `disabled` fill, preview at 40% opacity, `lock` instead of the handle, no remove, "Locked" |
| Loading | 28px spinner in the preview area, "Reading" |
| Error | 2px `error` border, `file-x` or `image-off`, "Can't be read". Remove still works |

- Handle and remove are always visible, because touch screens have no hover.
- While dragging, the target slot is a dashed 2px `primary` box with a `primary-tint` fill and "Drop here".
- Reordering must work by keyboard: Space picks up, arrows move, Space drops, Escape cancels. Announce the new position.
- After a removal, show a toast with "Undo" instead of asking first.
- With reduced motion, skip the tilt.

### Progress and download

One `surface` card, 28px padding, `rounded-md`, that changes in place. Header: 56px tile, title in `text-title`, file name in `ink-muted`. Buttons sit at the bottom.

| State | Tile | Content | Buttons |
|---|---|---|---|
| Waiting | Category color | "Ready to compress", empty bar, pages and size | "Compress PDF", "Change file" |
| Processing | Spinner on `primary-tint-strong` | "Compressing, 62%", bar, step list | "Cancel" |
| Success | `check` on `success` | "Your PDF is ready", result band | "Download PDF", "Compress another" |
| Downloading | `download` on `primary-tint-strong` | "Saving your PDF", result band | "Saving" (loading), second button disabled |
| Downloaded | `folder-check` on `success` | "Saved to your downloads", result band | "Download again", "Compress another" |
| Error | `triangle-alert` on `error` | "Compressing stopped at 62%", `error` bar, cause, "Your original file is unchanged." | A way forward, "Choose another file" |

- Bars are 8px tall with square ends: `line` track, `primary` fill, `role="progressbar"` with its values.
- Show a percentage only when it is real. Otherwise show the current step with a spinner.
- Steps: done is a `success` check, current is a spinner at 600 weight, next is a `minus` in `ink-muted`.
- The result band is `marker` with `on-marker` text: the main result in `.heading text-h2` on the left, before and after on the right. Leave it out when there is no meaningful result to show. Below it, one sentence in `text-body` if the result needs explaining, such as a size that couldn't be reached.
- Move focus to the title on success and on error.

**Options panel:** the settings beside the files, with 28px padding, a `text-title` title and the main button last. Below 1024px it is a bar at the bottom of the screen that opens upwards.

**Next tools:** under the card from success on. A `text-h4` title, "Do more with this PDF", then up to 4 small tool rows, in 2 columns from 640px. Each row is 60px tall with a 44px category tile and the name at 600. Picking one opens that tool with the finished file already added. A tool that isn't built has a `disabled` fill, no link and "Not ready yet". Show nothing when the file is over the size limit or no tool opens it.

### Navbar and mega menu

`surface` bar with a 1px `line` bottom border, about 76px tall. Left: logo, then Tools, Privacy, Help. Right: theme button, "Choose a file" (small primary).

- Links are 48px tall and 600 weight. Hover has a `sunken` fill. Open has a 3px `primary` underline and `chevron-up`.
- Tools loading shows a spinner in place of the chevron. Its error state shows `rotate-cw` and `error` text.
- The mega menu spans the bar and sits right below it, with `shadow-overlay`. It has four equal columns: PDF, Image, Convert, AI.
- Each column has a filled category header in `on-category`, then 48px links with a category icon. A hovered link gets the category `tint` and an `arrow-right`.
- The bottom strip is `sunken`, with "Find a tool" search on the left and "See all 20 tools" on the right. Take the number from the catalog.
- Open on click, not hover. Escape or an outside click closes it, and focus returns to Tools. Use a `<nav>` with lists of links, not `role="menu"`.

**Phone menu** (below 1024px): a full-screen `surface` panel. Logo and a 48px close button at the top. Each category is a 60px accordion row, with the open one filled in its category color. Privacy and Help come next, with "Choose a file" at the bottom. Lock page scroll and keep focus inside while it is open.

### Footer

`footer` background in both modes, with a `footer-line` outline in dark mode. Logo and the line "Always know where your files go." on the left, with "your files go." on a `marker` highlight that does not break across lines. Then five link columns: the four categories and Papertuck (About, Privacy, Terms, Guides, Help, Contact). Links are `footer-muted`, at least 44px tall, and turn `on-footer` on hover. The bottom row has the copyright line and a language picker. It offers हिन्दी only on pages that have a Hindi version.

### Language link

A live tool's page links to the same page in the other language: "हिन्दी में देखें" or "View in English", in the language it leads to, with the `Languages` icon. From 768px up it sits at the right end of the breadcrumb row. On phones it is above the how-to steps, in `primary`.

### Guides

- **List:** a page title and one line, then cards in two columns from 768px up: title, description and date.
- **Guide:** one column, up to 720px wide, at the left edge of the page. A breadcrumb with the date, the title, then the text in `text-body-lg`. Section titles are `text-h3` (`text-title` on phones) and smaller ones `text-h4`. Links are `primary`, 600 weight and underlined. It ends with links to the tools that help.

### About, privacy and terms

The column and text styles of a guide, without the breadcrumb and the tools at the end. While the text is a draft, a `warning-tint` box with a `warning` border above the title says so.

### Preview pictures

The picture that chats and social sites show beside a link is 1200 × 630px: logo, the tool's icon and name in large type, and "Free, no signup" on a `marker` highlight. The background is the tool's category color, or `primary` for other pages. Always in light mode colors.

### Toast

About 416px wide, `surface`, `rounded-md`, `shadow-overlay`. 22px icon, 600-weight title, one line in `text-label` and `ink-muted`, an optional underlined action, and a 44px dismiss button. Place it bottom right on desktop and full width at the bottom on phones.

| Type | Icon | Closes by itself |
|---|---|---|
| Info | `info` in `primary` | After 6 seconds |
| Success | `circle-check` in `success` | After 6 seconds |
| Loading | Spinner, with a progress bar along the bottom edge | When the work ends |
| Warning | `triangle-alert` in `warning` | No |
| Error | `circle-x` in `error` | No |

- Pause the timer while the toast is hovered or focused. Show at most three.
- Give toasts with an action, such as "Undo", at least 10 seconds.
- Use `role="status"`, or `role="alert"` for errors.

### Modal

460px wide, or 620px when it holds a place to draw, 24px padding, `surface`, `rounded-lg`, `shadow-overlay`, over `scrim`. Title in `text-title` with a close button, short text, optional field, then buttons on the right with the main one last. On phones it fills the width minus 20px on each side.

- **Confirm:** ask it as a question ("Remove all files?"), state the effect, and name both choices ("Keep files", "Remove 5 files"). Put focus on the safe choice.
- **Loading:** main button shows its spinner, and the other controls are disabled.
- **Error:** show it beside the field that caused it. Keep the modal open and keep what was typed.
- Use the native `<dialog>` with `showModal()`, or an accessible primitive. Focus stays inside, Escape closes it, and focus returns to where it was.
- Use modals only for something that blocks progress. Everything else is a toast or inline text.

## 11. Tool catalog

Keep this list in one data file that feeds the tools grid, mega menu, phone menu, search and footer. Descriptions marked * were drafted for this file and are not on the design canvas.

| Category | Tool | Lucide icon | Description |
|---|---|---|---|
| `pdf` | Merge PDF | `combine` | Join several PDFs into one |
| `pdf` | Split PDF | `scissors` | Pull pages into separate files * |
| `pdf` | Compress PDF | `minimize-2` | Make a PDF smaller to send |
| `pdf` | Sign PDF | `signature` | Add your signature to a page * |
| `pdf` | Protect PDF | `lock` | Lock a PDF with a password * |
| `pdf` | OCR PDF | `scan-search` | Make a scan easy to search * |
| `image` | Crop image | `crop` | Trim the edges of a picture |
| `image` | Resize image | `scaling` | Set an exact width and height |
| `image` | Compress image | `minimize-2` | Make a picture smaller to send * |
| `image` | Rotate image | `rotate-cw` | Turn a picture the right way up * |
| `image` | Add watermark | `stamp` | Put your name on a picture * |
| `convert` | PDF to Word | `file-type` | Turn a PDF into an editable file |
| `convert` | Word to PDF | `file-text` | Save a Word file as a PDF * |
| `convert` | Excel to PDF | `file-spreadsheet` | Save a spreadsheet as a PDF * |
| `convert` | PowerPoint to PDF | `presentation` | Save your slides as a PDF * |
| `convert` | PDF to JPG | `file-image` | Save each page as a picture * |
| `convert` | JPG to PDF | `images` | Put your pictures in one PDF * |
| `convert` | HEIC to JPG | `image-down` | Open iPhone photos anywhere |
| `convert` | HTML to PDF | `file-code` | Save a web page as a PDF * |
| `ai` | Extract text | `scan-text` | Copy the words out of a scan |
| `ai` | Remove background | `eraser` | Cut out the main subject |
| `ai` | Upscale image | `wand-sparkles` | Make a small picture larger * |

Category icons: PDF `file-text`, Image `image`, Convert `arrow-right-left`, AI `sparkles`.

## 12. Writing

- Use sentence case everywhere. No exclamation marks.
- Buttons say what they do. Loading text uses the same verb: "Compress PDF" becomes "Compressing".
- Errors say what happened, then what to do: "notes.pages can't be opened. Export it as a PDF, then add it again."
- When something fails, tell people their original file is unchanged, if that is true.

**The privacy promise is a technical requirement.** The interface says "Your files stay on your device." and "They open right here in your browser."

- Show those lines only on tools that run fully in the browser.
- If a tool sends a file to a server, say so before the file is chosen. State what is sent, where, and when it is deleted.
- A page-wide claim, such as the footer line, must be true for every live tool. Some use our server, so the home page and footer say "You always know where your files go", never "Your files stay on your device" or "no uploads". Don't write "most tools" until it is true of the live ones.
- A server tool shows "This tool uploads your file to our server. We delete it after 1 hour." in its header and again under its button. When the bot check is on, it adds "Cloudflare checks that the upload comes from a person." With the converter (`ARCHITECTURE.md` section 8.3) it says "We delete it as soon as your new file is ready."
- A limit says what happened and what to do, never an error code: "We're still working on 3 jobs from your network. Please wait a few minutes for one to finish, then try again."
- Do not add analytics, fonts or scripts that send file names or contents anywhere.

## 13. Open decisions

Ask before filling these in.

| Item | Status |
|---|---|
| The list of 25 tools | All built, not confirmed |
| Whether AI tools run in the browser or on a server | In the browser (December 2026). They show "Your files stay on your device" |
| How running costs are funded, and whether the site shows ads | Undecided. This file says no ads (section 2) |
| The name Papertuck | Domain and trademark not checked |
| Framework | Not chosen |

## 14. Checklist

Before a component is done:

- [ ] Every state listed for it exists and can be viewed on its own.
- [ ] It works in light and dark, using tokens only.
- [ ] It works by keyboard, with a visible focus ring.
- [ ] Text contrast is at least 4.5:1, and control borders are at least 3:1.
- [ ] Touch targets are at least 44px.
- [ ] It holds up at 320px wide, at 200% zoom and with long file names.
- [ ] Reduced motion is respected.
- [ ] Its wording is true for the tool it appears in.
