// The how-to steps and FAQ below each tool, keyed by the tool's slug in tools.ts.
// Kept apart from tools.ts because the navbar sends that file to every page. Import this
// one only from Server Components, so the text never adds to the JavaScript.

import type { Metadata } from 'next';

export interface ToolContent {
  /** For search results. The site's name is added after the title. */
  seo: { title: string; description: string };
  howTo: {
    title: string;
    /** Four steps fill the row on wide screens. */
    steps: readonly { title: string; text: string }[];
  };
  faq: {
    title: string;
    items: readonly { question: string; answer: string }[];
  };
}

/** Every `live` tool needs an entry. Answers must be true for how the tool really works. */
export const toolContent: Readonly<Record<string, ToolContent | undefined>> = {
  'merge-pdf': {
    seo: {
      title: 'Merge PDF files online, free and private',
      description:
        'Join PDFs into one file in the order you want. Free, with no sign-up. Your files are merged in your browser and never uploaded.',
    },
    howTo: {
      title: 'How to merge PDF files',
      steps: [
        {
          title: 'Add your PDFs',
          text: 'Drop them on the page, or choose them from your computer or phone.',
        },
        {
          title: 'Put them in order',
          text: 'Drag each file into place. File 1 comes first in the new PDF.',
        },
        {
          title: 'Choose your options',
          text: 'Name the new file and pick a page size, or keep the pages as they are.',
        },
        {
          title: 'Merge and download',
          text: 'Press the merge button, then save your new PDF. Your originals don’t change.',
        },
      ],
    },
    faq: {
      title: 'Questions about merging PDFs',
      items: [
        {
          question: 'Is it safe to merge PDFs here?',
          answer:
            'Yes. Your files are merged inside your browser and are never uploaded. Close the tab and they’re cleared from the page.',
        },
        {
          question: 'Will merging lower the quality?',
          answer:
            'No. Text and pictures are copied as they are, with no compression. That’s true even if you make every page A4.',
        },
        {
          question: 'Can I merge a PDF that has a password?',
          answer:
            'Not while it’s locked. Save a copy without the password first, then add that copy here.',
        },
        {
          question: 'Can I merge PDFs on my phone?',
          answer: 'Yes. Open this page in your phone’s browser and choose your files there.',
        },
      ],
    },
  },
};

/** The page title and description of a live tool, for its `page.tsx`. */
export function toolMetadata(slug: string): Metadata {
  const content = toolContent[slug];
  if (!content) throw new Error(`No content for "${slug}"`);
  return content.seo;
}
