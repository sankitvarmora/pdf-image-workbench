// The how-to steps and FAQ below each tool, keyed by the tool's slug in tools.ts.
// Kept apart from tools.ts because the navbar sends that file to every page. Import this
// one only from Server Components, so the text never adds to the JavaScript.

import type { Metadata } from 'next';
import type { Language } from './i18n/translate';
import { pageMetadata } from './seo';
import { toolContentHi } from './tool-content-hi';
import { getTool, toolHref } from './tools';

export interface ToolContent {
  /**
   * For search results. Say "free, no signup" in the title. The site's name is added after it,
   * so keep it under 48 characters.
   */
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
      title: 'Merge PDF files: free, no signup',
      description:
        'Join PDFs into one file in the order you want. Free, with no signup. Your files are merged in your browser and never uploaded.',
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
  'compress-pdf': {
    seo: {
      title: 'Compress PDF to 100 KB: free, no signup',
      description:
        'Make a PDF smaller, or fit it under the size limit of a form. Free, with no signup. Your file is compressed in your browser and never uploaded.',
    },
    howTo: {
      title: 'How to compress a PDF',
      steps: [
        {
          title: 'Add your PDF',
          text: 'Drop it on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Choose how to compress',
          text: 'Recommended suits most files. For a form, pick “Fit under a size”.',
        },
        { title: 'Press the button', text: 'We make the pictures inside your PDF smaller.' },
        { title: 'Download it', text: 'Save your new PDF. Your original doesn’t change.' },
      ],
    },
    faq: {
      title: 'Questions about compressing PDFs',
      items: [
        {
          question: 'Is my file uploaded?',
          answer:
            'No. Your PDF is compressed inside your browser and never leaves your device. Close the tab and it’s cleared from the page.',
        },
        {
          question: 'How do I get a PDF under 200 KB?',
          answer:
            'Choose “Fit under a size”, then 200 KB. We keep the best quality that fits. If a file can’t get that small, we give you the smallest one we can make and tell you.',
        },
        {
          question: 'Will it look worse?',
          answer:
            'Typed text stays sharp. Photos and scans get softer, and more so for a very small size. Check that you can read a scan before you send it.',
        },
        {
          question: 'Why did my PDF hardly get smaller?',
          answer:
            'We save space mostly on color and gray pictures. A PDF that is mostly text, or a black and white scan, is often small already. Pictures in print colors (CMYK) stay as they are.',
        },
        {
          question: 'Does a digital signature still work?',
          answer:
            'No. Any change to a signed PDF makes its digital signature invalid. Compress the file first, then sign it.',
        },
      ],
    },
  },
  'word-to-pdf': {
    seo: {
      title: 'Word to PDF converter: free, no signup',
      description:
        'Turn DOCX and DOC files into PDFs. Free, with no signup. Your file is converted on our server and deleted after 1 hour.',
    },
    howTo: {
      title: 'How to turn a Word file into a PDF',
      steps: [
        {
          title: 'Add your file',
          text: 'Drop a Word file on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Press the button',
          text: 'Your file is uploaded to our server and converted there.',
        },
        { title: 'Wait a moment', text: 'Most files take a few seconds after the upload.' },
        { title: 'Download the PDF', text: 'Save your new PDF. Your original doesn’t change.' },
      ],
    },
    faq: {
      title: 'Questions about Word to PDF',
      items: [
        {
          question: 'Is my file safe?',
          answer:
            'Yes. Your file goes to our server only to make the PDF, and it’s deleted after 1 hour. If you cancel, it’s deleted right away.',
        },
        {
          question: 'Will it look the same?',
          answer:
            'Usually very close. We don’t have every font, so a file with a rare font can look a little different.',
        },
        {
          question: 'Does it work with Hindi?',
          answer:
            'Yes. Hindi and other Indian scripts are kept, as long as the file uses normal Unicode text. Old fonts such as Kruti Dev aren’t supported.',
        },
        {
          question: 'Can I convert a file with a password?',
          answer: 'No. Remove the password first, then add the file again.',
        },
      ],
    },
  },
  'excel-to-pdf': {
    seo: {
      title: 'Excel to PDF converter: free, no signup',
      description:
        'Turn XLSX and XLS files into PDFs. Free, with no signup. Your file is converted on our server and deleted after 1 hour.',
    },
    howTo: {
      title: 'How to turn an Excel file into a PDF',
      steps: [
        {
          title: 'Add your file',
          text: 'Drop an Excel file on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Press the button',
          text: 'Your file is uploaded to our server and converted there.',
        },
        { title: 'Wait a moment', text: 'Most files take a few seconds after the upload.' },
        { title: 'Download the PDF', text: 'Save your new PDF. Your original doesn’t change.' },
      ],
    },
    faq: {
      title: 'Questions about Excel to PDF',
      items: [
        {
          question: 'Is my file safe?',
          answer:
            'Yes. Your file goes to our server only to make the PDF, and it’s deleted after 1 hour. If you cancel, it’s deleted right away.',
        },
        {
          question: 'Will it look the same?',
          answer:
            'Usually very close. We don’t have every font, so a file with a rare font can look a little different.',
        },
        {
          question: 'Why is my sheet split over several pages?',
          answer:
            'The PDF follows the print settings in your file. In Excel, set the page to landscape or “Fit to 1 page wide”, save, then convert it again.',
        },
        {
          question: 'Can I convert a file with a password?',
          answer: 'No. Remove the password first, then add the file again.',
        },
      ],
    },
  },
  'powerpoint-to-pdf': {
    seo: {
      title: 'PowerPoint to PDF: free, no signup',
      description:
        'Turn PPTX and PPT files into PDFs. Free, with no signup. Your file is converted on our server and deleted after 1 hour.',
    },
    howTo: {
      title: 'How to turn a presentation into a PDF',
      steps: [
        {
          title: 'Add your file',
          text: 'Drop a presentation on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Press the button',
          text: 'Your file is uploaded to our server and converted there.',
        },
        { title: 'Wait a moment', text: 'Most files take a few seconds after the upload.' },
        { title: 'Download the PDF', text: 'Save your new PDF. Your original doesn’t change.' },
      ],
    },
    faq: {
      title: 'Questions about PowerPoint to PDF',
      items: [
        {
          question: 'Is my file safe?',
          answer:
            'Yes. Your file goes to our server only to make the PDF, and it’s deleted after 1 hour. If you cancel, it’s deleted right away.',
        },
        {
          question: 'Will it look the same?',
          answer:
            'Usually very close. We don’t have every font, so a file with a rare font can look a little different.',
        },
        {
          question: 'What happens to animations?',
          answer:
            'They don’t move in a PDF. Each slide becomes one page, with everything on it visible.',
        },
        {
          question: 'Can I convert a file with a password?',
          answer: 'No. Remove the password first, then add the file again.',
        },
      ],
    },
  },
  'pdf-to-word': {
    seo: {
      title: 'PDF to Word converter: free, no signup',
      description:
        'Turn a PDF into a Word file you can edit. Free, with no signup. Your file is converted on our server and deleted after 1 hour.',
    },
    howTo: {
      title: 'How to turn a PDF into a Word file',
      steps: [
        {
          title: 'Add your PDF',
          text: 'Drop it on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Press the button',
          text: 'Your PDF is uploaded to our server and converted there.',
        },
        { title: 'Wait a moment', text: 'Most files take a few seconds after the upload.' },
        {
          title: 'Download the Word file',
          text: 'Open it in Word or Google Docs and make your changes.',
        },
      ],
    },
    faq: {
      title: 'Questions about PDF to Word',
      items: [
        {
          question: 'Is my file safe?',
          answer:
            'Yes. Your file goes to our server only to make the Word file, and it’s deleted after 1 hour. If you cancel, it’s deleted right away.',
        },
        {
          question: 'How good is the result?',
          answer:
            'Pages look close to the PDF, but each line of text is in a box of its own. That’s fine for small changes. For a big rewrite, copying the text may be easier.',
        },
        {
          question: 'Does it work with Hindi?',
          answer:
            'Not well. Hindi and other Indian scripts often come out with letters in the wrong order, so check the text before you use it.',
        },
        {
          question: 'Can I convert a scan?',
          answer:
            'The pages come out as pictures, so you can’t edit the words. Use OCR PDF to get the text from a scan.',
        },
      ],
    },
  },
  'ocr-pdf': {
    seo: {
      title: 'OCR PDF in Hindi, English: free, no signup',
      description:
        'Turn a scanned PDF into one you can search and copy from, in Hindi and English. Free, with no signup. Your file is read on our server and deleted after 1 hour.',
    },
    howTo: {
      title: 'How to make a scan searchable',
      steps: [
        {
          title: 'Add your scan',
          text: 'Drop a scanned PDF on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Choose the language',
          text: 'Pick English, Hindi or both. One language gives a better result.',
        },
        {
          title: 'Press the button',
          text: 'Your PDF is uploaded to our server and read there. Long scans take a few minutes.',
        },
        { title: 'Download the file', text: 'Save a PDF you can search, or just the text.' },
      ],
    },
    faq: {
      title: 'Questions about OCR',
      items: [
        {
          question: 'Is my file safe?',
          answer:
            'Yes. Your file goes to our server only to read the words, and it’s deleted after 1 hour. If you cancel, it’s deleted right away.',
        },
        {
          question: 'How accurate is it?',
          answer:
            'Clear, printed pages work best. Handwriting, blurred photos and small numbers often have mistakes, so check anything important.',
        },
        {
          question: 'Does the PDF look different?',
          answer:
            'No. The pages stay as they are. The words are added on top, where you can’t see them but can select and search them.',
        },
        {
          question: 'How long does it take?',
          answer:
            'It depends on the number of pages and how busy our server is. Keep the page open until it’s done.',
        },
      ],
    },
  },
  'split-pdf': {
    seo: {
      title: 'Split PDF by pages: free, no signup',
      description:
        'Pull pages out of a PDF, or save every page as its own file. Free, with no signup. Your PDF is split in your browser and never uploaded.',
    },
    howTo: {
      title: 'How to split a PDF',
      steps: [
        {
          title: 'Add your PDF',
          text: 'Drop it on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Choose how to split',
          text: 'Take every page on its own, groups of pages, or only the pages you type.',
        },
        { title: 'Press Split PDF', text: 'The pages are copied in your browser.' },
        { title: 'Download the result', text: 'One file comes as a PDF, several in one ZIP.' },
      ],
    },
    faq: {
      title: 'Questions about splitting PDFs',
      items: [
        {
          question: 'Is it safe to split a PDF here?',
          answer: 'Yes. Your PDF is split inside your browser and is never uploaded.',
        },
        {
          question: 'How do I take out only some pages?',
          answer:
            'Choose “Pages I choose” and type them, such as 1-3, 5. Switch on “Put them in one PDF” to get one file.',
        },
        {
          question: 'Will the pages look different?',
          answer:
            'No. Text and pictures are copied as they are. Links and form fields on the pages you keep still work.',
        },
        {
          question: 'Can I use a PDF that has a password?',
          answer:
            'Not while it’s locked. Save a copy without the password first, then add that copy here.',
        },
      ],
    },
  },
  'pdf-to-jpg': {
    seo: {
      title: 'PDF to JPG or PNG: free, no signup',
      description:
        'Save the pages of a PDF as JPG or PNG pictures, for a screen or for printing. Free, with no signup, and never uploaded.',
    },
    howTo: {
      title: 'How to turn a PDF into JPG',
      steps: [
        {
          title: 'Add your PDF',
          text: 'Drop it on the page, or choose it from your computer or phone.',
        },
        {
          title: 'Choose the pictures',
          text: 'Pick JPG or PNG, the quality, and the pages if you don’t need all.',
        },
        { title: 'Press PDF to JPG', text: 'Each page is drawn in your browser.' },
        { title: 'Download the result', text: 'One page comes as a picture, several in one ZIP.' },
      ],
    },
    faq: {
      title: 'Questions about PDF to JPG',
      items: [
        {
          question: 'Is my PDF uploaded?',
          answer: 'No. The pages are drawn inside your browser and never sent anywhere.',
        },
        {
          question: 'Which quality should I choose?',
          answer:
            '“Clear” is right for reading and sharing. Choose “For printing” for the most detail. Very large pages get a little less, because phones can’t draw more.',
        },
        {
          question: 'JPG or PNG?',
          answer: 'JPG files are smaller and work everywhere. PNG keeps small text sharper.',
        },
        {
          question: 'Can I use a PDF that has a password?',
          answer:
            'Not while it’s locked. Save a copy without the password first, then add that copy here.',
        },
      ],
    },
  },
  'jpg-to-pdf': {
    seo: {
      title: 'JPG to PDF: free, no signup',
      description:
        'Put your JPG, PNG or WebP pictures in one PDF, in the order you want. Free, with no signup. Your pictures are never uploaded.',
    },
    howTo: {
      title: 'How to turn pictures into a PDF',
      steps: [
        {
          title: 'Add your pictures',
          text: 'Drop them on the page, or choose them. Use JPG, PNG or WebP.',
        },
        {
          title: 'Put them in order',
          text: 'Drag each picture into place. Each one gets its own page.',
        },
        {
          title: 'Choose the pages',
          text: 'Pick A4 or pages as large as each picture, with or without a border.',
        },
        { title: 'Convert and download', text: 'Save your new PDF. Your pictures don’t change.' },
      ],
    },
    faq: {
      title: 'Questions about JPG to PDF',
      items: [
        {
          question: 'Are my pictures uploaded?',
          answer: 'No. They’re put in the PDF inside your browser and never sent anywhere.',
        },
        {
          question: 'Will my photos lose quality?',
          answer:
            'Most JPGs and all PNGs keep their quality. WebP files, and JPGs that the camera saved turned, are saved again as a JPG with high quality.',
        },
        {
          question: 'How many pictures can I add?',
          answer: 'Up to 20 at a time. For more, make two PDFs and join them with Merge PDF.',
        },
        {
          question: 'Does the PDF show where a photo was taken?',
          answer: 'No. The location and camera details of your photos aren’t copied into the PDF.',
        },
      ],
    },
  },
  'rotate-image': {
    seo: {
      title: 'Rotate images: free, no signup',
      description:
        'Turn JPG, PNG or WebP pictures left, right or upside down, or make a mirror image. Free, with no signup, and never uploaded.',
    },
    howTo: {
      title: 'How to rotate a picture',
      steps: [
        {
          title: 'Add your pictures',
          text: 'Drop them on the page, or choose them. Use JPG, PNG or WebP.',
        },
        {
          title: 'Choose which way',
          text: 'Turn right, left or upside down, and switch on the mirror image if you need it.',
        },
        { title: 'Press the rotate button', text: 'Every picture turns the same way.' },
        {
          title: 'Download the result',
          text: 'Your originals don’t change. Several pictures come in one ZIP.',
        },
      ],
    },
    faq: {
      title: 'Questions about rotating pictures',
      items: [
        {
          question: 'Are my pictures uploaded?',
          answer: 'No. They’re turned inside your browser and never sent anywhere.',
        },
        {
          question: 'Can I do several pictures at once?',
          answer:
            'Yes, up to 20. They all get the same settings, and you download them in one ZIP.',
        },
        {
          question: 'Will my picture lose quality?',
          answer:
            'A PNG keeps every pixel. A JPG or WebP is saved again with high quality, so you’re unlikely to see a difference.',
        },
        {
          question: 'Why does my photo look turned only in some apps?',
          answer:
            'Some cameras save the photo sideways with a note to turn it, and some apps ignore the note. Pictures saved here are really turned, so they look right everywhere.',
        },
      ],
    },
  },
  'resize-image': {
    seo: {
      title: 'Resize images in pixels: free, no signup',
      description:
        'Set the width and height of a JPG, PNG or WebP picture in pixels or percent. Free, with no signup, and never uploaded.',
    },
    howTo: {
      title: 'How to resize a picture',
      steps: [
        {
          title: 'Add your pictures',
          text: 'Drop them on the page, or choose them. Use JPG, PNG or WebP.',
        },
        {
          title: 'Choose the size',
          text: 'Type a width, a height or both in pixels, or a percent.',
        },
        {
          title: 'Press the resize button',
          text: 'Keep the shape, or stretch the picture to your exact size.',
        },
        {
          title: 'Download the result',
          text: 'Your originals don’t change. Several pictures come in one ZIP.',
        },
      ],
    },
    faq: {
      title: 'Questions about resizing pictures',
      items: [
        {
          question: 'Are my pictures uploaded?',
          answer: 'No. They’re resized inside your browser and never sent anywhere.',
        },
        {
          question: 'Can I do several pictures at once?',
          answer:
            'Yes, up to 20. They all get the same settings, and you download them in one ZIP.',
        },
        {
          question: 'How do I get an exact width and height?',
          answer:
            'Type both, and switch off “Keep the shape”. The picture is stretched if its shape is different, so crop it first if that looks wrong.',
        },
        {
          question: 'Can I make a small picture larger?',
          answer: 'Yes, but it gets softer. Resizing can’t add details that aren’t in the picture.',
        },
      ],
    },
  },
  'compress-image': {
    seo: {
      title: 'Compress image to 50 KB: free, no signup',
      description:
        'Make JPG, PNG or WebP pictures smaller, or fit them under 20 KB, 50 KB or your own limit. Free, with no signup, and never uploaded.',
    },
    howTo: {
      title: 'How to compress a picture',
      steps: [
        {
          title: 'Add your pictures',
          text: 'Drop them on the page, or choose them. Use JPG, PNG or WebP.',
        },
        {
          title: 'Choose how small',
          text: 'Take the recommended setting, or a size limit such as 50 KB.',
        },
        {
          title: 'Press the compress button',
          text: 'We keep the best quality that fits your size.',
        },
        {
          title: 'Download the result',
          text: 'Your originals don’t change. Several pictures come in one ZIP.',
        },
      ],
    },
    faq: {
      title: 'Questions about compressing pictures',
      items: [
        {
          question: 'Are my pictures uploaded?',
          answer: 'No. They’re made smaller inside your browser and never sent anywhere.',
        },
        {
          question: 'How do I get a photo under 50 KB for a form?',
          answer:
            'Choose “Fit under a size”, then 50 KB. If a lower quality isn’t enough, the width and height get smaller too, and we tell you.',
        },
        {
          question: 'Can I do several pictures at once?',
          answer:
            'Yes, up to 20. They all get the same settings, and you download them in one ZIP.',
        },
        {
          question: 'Does a PNG stay a PNG?',
          answer:
            'Yes, also with a transparent background. It gets fewer colors, which can show in photos. For photos, JPG files are much smaller.',
        },
      ],
    },
  },
  'add-watermark': {
    seo: {
      title: 'Add a watermark: free, no signup',
      description:
        'Write your name or shop on JPG, PNG or WebP pictures, in a corner or all over. Free, with no signup, and never uploaded.',
    },
    howTo: {
      title: 'How to add a watermark',
      steps: [
        {
          title: 'Add your pictures',
          text: 'Drop them on the page, or choose them. Use JPG, PNG or WebP.',
        },
        { title: 'Type your text', text: 'Such as your name or your shop. Hindi works too.' },
        {
          title: 'Choose the look',
          text: 'Pick the place, size and color, and make it faint if you like.',
        },
        {
          title: 'Mark and download',
          text: 'Your originals don’t change. Several pictures come in one ZIP.',
        },
      ],
    },
    faq: {
      title: 'Questions about watermarks',
      items: [
        {
          question: 'Are my pictures uploaded?',
          answer: 'No. They’re marked inside your browser and never sent anywhere.',
        },
        {
          question: 'Can I do several pictures at once?',
          answer:
            'Yes, up to 20. They all get the same settings, and you download them in one ZIP.',
        },
        {
          question: 'Can someone remove the watermark?',
          answer:
            'A mark in a corner can be cut off. “All over the picture” is much harder to remove, but no watermark is perfect.',
        },
        { question: 'Can I use my logo?', answer: 'Not yet. This tool adds text only.' },
      ],
    },
  },
};

/** The page's title, description, address and preview picture, for the tool's `page.tsx`. */
export function toolMetadata(slug: string, language: Language = 'en'): Metadata {
  const tool = getTool(slug);
  return pageMetadata({
    ...contentOf(slug, language).seo,
    path: toolHref(tool, language),
    image: slug,
    language,
    translations: { en: toolHref(tool), hi: toolHref(tool, 'hi') },
  });
}

export function contentOf(slug: string, language: Language = 'en'): ToolContent {
  const content = (language === 'hi' ? toolContentHi : toolContent)[slug];
  if (!content) throw new Error(`No content for "${slug}" in "${language}"`);
  return content;
}
