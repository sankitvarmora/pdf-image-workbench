import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { countFiles, countPages } from '../format';
import { serverNotice, serverSteps } from '../server-job';
import { footerPages } from '../site';
import { categories, toolIntro, tools } from '../tools';
import { hindi } from './hi';
import { createTranslate } from './translate';

const t = createTranslate(hindi);
const web = new URL('../../', import.meta.url);

/** Text with no English sentence left in it. Names such as PDF and Cloudflare are fine. */
const isHindi = (text: string) =>
  /[\u0900-\u097f]/.test(text) && !/[a-z'’]+ [a-z'’]+ [a-z'’]+/i.test(text);

function sources(folder: string): string {
  return readdirSync(new URL(folder, web), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
    .map((name) => readFileSync(new URL(`${folder}${name}`, web), 'utf8'))
    .join('\n');
}

/** Every string that the code gives to `call`, with `{x}` for each value in it. */
function strings(code: string, call: RegExp): string[] {
  const quoted = /(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/.source;
  return Array.from(code.matchAll(new RegExp(call.source + quoted, 'g')), (match) =>
    (match[1] ?? match[2] ?? match[3]).replace(/\\(.)/g, '$1'),
  );
}

describe('Hindi', () => {
  it('keeps the same values as the English text', () => {
    const values = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [english, translation] of Object.entries(hindi)) {
      expect(values(translation), english).toEqual(values(english));
    }
  });

  it('has the name of every tool, category and page', () => {
    const names = [
      ...tools.map((tool) => tool.name),
      ...tools.filter((tool) => tool.status === 'live').map(toolIntro),
      ...categories.flatMap((category) => [category.name, category.linkLabel]),
      ...footerPages.map((page) => page.label),
      ...serverSteps('Reading the words'),
    ];
    for (const name of names) expect(hindi, name).toHaveProperty([name]);
    expect(isHindi(t(serverNotice))).toBe(true);
  });

  it('has every fixed text in the components', () => {
    const fixed = strings(sources('components/'), /\bt\(\s*/).filter(
      (text) => !text.includes('${'),
    );
    expect(fixed.length).toBeGreaterThan(40);
    for (const text of fixed) expect(hindi, text).toHaveProperty([text]);
  });

  it('has every fixed label, help text and step in the tools', () => {
    const code = sources('features/');
    const texts = [
      ...strings(code, /\b(?:label|help|headline|acceptLabel)(?:=|: )/),
      ...strings(code, /new ToolError\(\s*/),
      ...strings(code, /\bstep: \d, action: /),
    ].filter(
      (text) => !text.includes('${') && !/^\d+ [KM]B$|^\d+:\d+$|^(?:PDF|A4|JPG|PNG)$/.test(text),
    );
    expect(texts.length).toBeGreaterThan(20);
    for (const text of texts) expect(isHindi(t(text)), text).toBe(true);
  });

  it.each(['../api/internal/jobs/job.go', '../api/internal/httpx/problem.go'])(
    'has every message for people in %s',
    (path) => {
      const messages = strings(
        readFileSync(new URL(path, web), 'utf8'),
        /(?:return |file \+ |,\s*)/,
      )
        .filter((text) => /[a-z] [a-z].*\.$/.test(text))
        .map((text) => (text.startsWith(' ') ? `File 2${text}` : text));
      expect(messages.length).toBeGreaterThan(5);
      for (const message of messages) expect(isHindi(t(message)), message).toBe(true);
    },
  );

  it.each([
    'Merge 3 files',
    "2 files didn't fit",
    'This tool takes up to 20 files at a time. We kept the first 20.',
    'Merging stopped at 62%',
    'Compressing stopped',
    'Your Word file is ready',
    'Do more with this PDF',
    'Add more PDFs',
    'Add at least 2 files.',
    'See all 25 tools',
    'Over 500 pages',
    '12% smaller',
    'Type a size from 20 to 100000 KB.',
    'We couldn’t get it under 100 KB. This is the smallest we can make it. A file with fewer pages may fit.',
    "We're still working on 3 jobs from your network. Please wait a few minutes for one to finish, then try again.",
    'File 2 is larger than 100 MB. Make it smaller or split it, then try again.',
    'Merge another',
    'Compress another',
    'Rotate 2 files',
    'Now 1200 × 800 pixels.',
    'Type pages from 1 to 12, such as 1-3, 5.',
    'Your ZIP is ready',
    'Do more with this image',
    'Turn left, mirrored',
    'Your picture.jpg would be over 100 megapixels. Choose a smaller size, then try again.',
    'Convert another',
    'Read another',
    'Your original file is unchanged.',
    countFiles(1),
    countPages(4),
  ])('translates "%s"', (text) => {
    expect(isHindi(t(text)), t(text)).toBe(true);
  });

  it('leaves file names alone', () => {
    expect(t("Add more PDFs.pdf can't be opened")).toBe('Add more PDFs.pdf नहीं खुल सकती');
    expect(t('a.png, b.png. Use PDF. We kept the other 2 files.')).toBe(
      'a.png, b.png. PDF इस्तेमाल करें। बाकी 2 फ़ाइलें हमने रख ली हैं।',
    );
    expect(t('report.pdf')).toBe('report.pdf');
  });
});
