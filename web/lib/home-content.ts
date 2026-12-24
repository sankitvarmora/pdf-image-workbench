import type { FaqItem } from '@/components/faq';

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
    answer: '[ANSWER: file size limits]',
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

/** From docs/designs/home-desktop.png. Prices and features aren't final, see DESIGN.md 13. */
export const proOffer = {
  title: 'Do more with Papertuck Pro',
  features: [
    '200 AI uses a month',
    '100 files at a time, up to 500 MB each',
    'Your settings remembered for every tool',
  ],
  price: '₹167',
  terms: 'a month, when you pay ₹1,999 for the year',
};
