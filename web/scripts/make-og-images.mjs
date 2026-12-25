// Makes the pictures that chats and social sites show beside a link: public/og/<language>/*.png,
// and the icon for iPhones. Run it after you add a tool or a guide, or change a name.
//
// A real browser draws them, because the picture maker in Next.js breaks Hindi letters apart.
// It uses Chrome from this computer. Set CHROME_PATH if it's somewhere unusual.

import { mkdirSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright-core';
import { posts } from '../lib/blog.ts';
import { hindi } from '../lib/i18n/hi.ts';
import { liveTools } from '../lib/tools.ts';

const web = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, web));
const font = (family, file, range = '100 900') =>
  `@font-face { font-family: '${family}'; font-weight: ${range}; font-stretch: 62% 125%;
    src: url(data:font/woff2;base64,${read(`node_modules/@fontsource${file}`).toString('base64')}); }`;

const styles = `
  ${read('styles/tokens.css')}
  ${font('Archivo', '-variable/archivo/files/archivo-latin-wdth-normal.woff2')}
  ${font('Plex', '-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2')}
  ${font('Devanagari', '/ibm-plex-sans-devanagari/files/ibm-plex-sans-devanagari-devanagari-700-normal.woff2', '600 900')}
  * { margin: 0; box-sizing: border-box }
  body { width: 1200px; height: 630px; padding: 72px; display: flex; flex-direction: column;
    justify-content: space-between; color: var(--pt-on-category); font: 600 34px/1.4 Plex, Devanagari }
  .brand { display: flex; align-items: center; gap: 20px; font: 650 40px/1 Archivo; font-stretch: 120% }
  .brand svg { width: 60px }
  .main { display: flex; align-items: center; gap: 48px }
  .main svg { width: 150px; height: 150px; stroke-width: 1.5; flex: none }
  h1 { font: 650 84px/1.15 Archivo, Devanagari; font-stretch: 120%; letter-spacing: -.025em; text-wrap: balance }
  h1.long { font-size: 68px }
  :lang(hi) h1 { letter-spacing: 0; line-height: 1.35 }
  .badge { align-self: start; background: var(--pt-marker); color: var(--pt-on-marker); padding: 8px 20px }
`;

const logo = `<svg viewBox="0 0 30 29"><path fill="var(--pt-on-category)" d="M5 0h20v15h5v14H0V15h5z"/>
  <path fill="var(--pt-marker)" d="M7 2h16v13H7z"/><path fill="var(--pt-on-marker)" d="M10 5h10v2H10zM10 9h10v2H10z"/></svg>`;

const badges = { en: 'Free, no signup', hi: 'फ़्री, बिना साइनअप' };

const pages = [
  { name: 'home', title: 'Fix PDFs and images fast', color: 'primary' },
  { name: 'tools', title: 'PDF and image tools', color: 'primary' },
  { name: 'blog', title: 'Guides for PDFs and photos', color: 'primary' },
  ...posts.map((post) => ({ name: post.slug, title: post.title, color: 'primary' })),
  ...liveTools.flatMap((tool) => {
    const picture = {
      name: tool.slug,
      color: tool.category,
      icon: renderToStaticMarkup(createElement(tool.icon)),
    };
    return [
      { ...picture, title: tool.name },
      { ...picture, title: hindi[tool.name], language: 'hi' },
    ];
  }),
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const { name, title, color, icon = '', language = 'en' } of pages) {
    await page.setContent(`<!doctype html><html lang="${language}"><style>${styles}</style>
      <body style="background: var(--pt-${color})"><div class="brand">${logo}Papertuck</div>
      <div class="main">${icon}<h1 class="${title.length > 30 ? 'long' : ''}">${title}</h1></div>
      <p class="badge">${badges[language]}</p></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    mkdirSync(new URL(`public/og/${language}/`, web), { recursive: true });
    await page.screenshot({ path: new URL(`public/og/${language}/${name}.png`, web).pathname });
  }

  await page.setViewportSize({ width: 180, height: 180 });
  await page.setContent(`<style>${read('styles/tokens.css')} body { margin: 0; height: 180px;
    display: grid; place-items: center; background: var(--pt-primary) } svg { width: 110px }</style>${logo}`);
  await page.screenshot({ path: new URL('app/apple-icon.png', web).pathname });
  console.log(`Made ${pages.length} pictures in public/og/`);
} finally {
  await browser.close();
}
