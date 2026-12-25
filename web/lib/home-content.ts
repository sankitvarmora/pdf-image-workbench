import type { FaqItem } from '@/components/faq';
import { countsUse } from '@/lib/analytics';
import { limits } from '@/src/config/limits';

// Text in [BRACKETS] is a placeholder. Replace it with real content before launch, and
// never make up a quote or an answer.

export const homeFaq: readonly FaqItem[] = [
  {
    question: 'Are my files uploaded anywhere?',
    answer:
      'It depends on the tool. Some, such as Merge PDF, run inside your browser, so your files stay on your device. Others, such as PDF to Word, need our server. They say so before you choose a file.',
  },
  {
    question: 'When are my files deleted?',
    answer:
      'Close the tab and your files are cleared from the page. Files that a tool sent to our server are deleted within 1 hour.',
  },
  {
    question: 'Do I need an account?',
    answer: 'No. Open a tool and start. You don’t need an account or an email address.',
  },
  {
    question: 'Do you use cookies or track me?',
    answer:
      'No. We set no cookies, and nothing on this site recognizes you.' +
      // Must match lib/analytics.ts.
      (countsUse
        ? ' We only count how often each tool is used, whether it worked, about how long it took, the rough size of the files, and which tool is used next. File names, their contents and who you are never go into those counts.'
        : ''),
  },
  {
    question: 'Which files can I use?',
    answer:
      'PDF, Word, Excel, PowerPoint, saved web pages, JPG, PNG, WebP and HEIC. Each tool lists the types it opens.',
  },
  {
    question: 'Is there a file size limit?',
    answer: `Yes. Each file can be up to ${limits.maxFileMB} MB, with up to ${limits.maxFiles} files at a time and ${limits.maxPages} pages in each PDF. A picture can have up to ${limits.maxMegapixels} million pixels. The limits are the same for everyone.`,
  },
  {
    question: 'Do the AI tools work the same way?',
    answer:
      'Yes, and they all run in your browser, so your pictures stay on your device. The first time you use one, your browser loads the program for it, up to 44 MB.',
  },
];

export const testimonials: readonly { quote: string; name: string; role: string }[] = [
  {
    quote: '[CUSTOMER QUOTE: why privacy mattered to them]',
    name: '[NAME]',
    role: '[JOB, COMPANY]',
  },
  {
    quote: '[CUSTOMER QUOTE: a task that got faster]',
    name: '[NAME]',
    role: '[JOB, COMPANY]',
  },
  {
    quote: '[CUSTOMER QUOTE: why they switched from another site]',
    name: '[NAME]',
    role: '[JOB, COMPANY]',
  },
];
