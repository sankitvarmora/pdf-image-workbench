import type { FaqItem } from '@/components/faq';
import { limits } from '@/src/config/limits';

// Text in [BRACKETS] is a placeholder. Replace it with real content before launch, and
// never make up a quote or an answer.

export const homeFaq: readonly FaqItem[] = [
  {
    question: 'Are my files uploaded anywhere?',
    answer:
      'No. The tools run inside your browser, so your files stay on your device the whole time.',
  },
  {
    question: 'When are my files deleted?',
    answer: 'Close the tab and your files are cleared from the page. We have no copy to delete.',
  },
  {
    question: 'Do I need an account?',
    answer: 'No. Open a tool and start. You don’t need an account or an email address.',
  },
  {
    question: 'Which files can I use?',
    answer: 'PDF, JPG, PNG and HEIC. Each tool lists the types it opens.',
  },
  {
    question: 'Is there a file size limit?',
    answer: `Yes. Each file can be up to ${limits.maxFileMB} MB, with up to ${limits.maxFiles} files at a time and ${limits.maxPages} pages in each PDF. The limits are the same for everyone.`,
  },
  {
    question: 'Do the AI tools work the same way?',
    answer: '[ANSWER: whether AI tools run in the browser or on a server]',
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
