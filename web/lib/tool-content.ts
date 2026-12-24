// The how-to steps and FAQ below each tool, keyed by the tool's slug in tools.ts.
// Kept apart from tools.ts because the navbar sends that file to every page. Import this
// one only from Server Components, so the text never adds to the JavaScript.

export interface ToolContent {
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
          answer: 'No. Each page is copied into the new file as it is.',
        },
        {
          question: 'Can I merge PDFs on my phone?',
          answer: 'Yes. Open this page in your phone’s browser and choose your files there.',
        },
      ],
    },
  },
};
