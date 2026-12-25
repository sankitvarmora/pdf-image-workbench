import {
  ArrowRightLeft,
  Combine,
  Crop,
  Eraser,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType,
  Image,
  ImageDown,
  Images,
  LayoutGrid,
  Lock,
  Minimize2,
  Pencil,
  Presentation,
  RotateCw,
  Scaling,
  ScanSearch,
  ScanText,
  Scissors,
  Signature,
  Sparkles,
  Stamp,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import type { Language } from './i18n/translate';

// The one list of tools. The navbar, phone menu, footer, home grid, all-tools page
// and tool routes all read from here. Page copy (how-to and FAQ) is in tool-content.ts.

export type CategoryId = 'pdf' | 'image' | 'convert' | 'ai';

/** `planned` tools show a "not ready yet" page. Change to `live` when the tool ships. */
export type ToolStatus = 'planned' | 'live';

/** Kinds of file a person can add. HEIC is apart because few tools can read it. */
export type FileKind = 'pdf' | 'image' | 'heic';

export interface Category {
  id: CategoryId;
  name: string;
  /** Link text for the category on its own, such as in the phone footer. */
  linkLabel: string;
  description: string;
  icon: LucideIcon;
}

export interface Tool {
  name: string;
  slug: string;
  icon: LucideIcon;
  category: CategoryId;
  /** Under 34 characters, so it fits on one line of a tool card. */
  description: string;
  /** One sentence for the top of the tool's page. Falls back to `description`. */
  intro?: string;
  /** What the tool opens. Used to suggest tools for a file. */
  accepts: readonly FileKind[];
  status: ToolStatus;
  /** Set for a live tool that uploads files. The page must show `serverNotice`. */
  onServer?: true;
}

export const categories: readonly Category[] = [
  {
    id: 'pdf',
    name: 'PDF',
    linkLabel: 'PDF tools',
    description: 'Merge, split, sign and shrink',
    icon: FileText,
  },
  {
    id: 'image',
    name: 'Image',
    linkLabel: 'Image tools',
    description: 'Crop, resize and tidy up photos',
    icon: Image,
  },
  {
    id: 'convert',
    name: 'Convert',
    linkLabel: 'Convert files',
    description: 'Change one file type to another',
    icon: ArrowRightLeft,
  },
  {
    id: 'ai',
    name: 'AI',
    linkLabel: 'AI tools',
    description: 'Read text and clean up photos',
    icon: Sparkles,
  },
];

export const tools: readonly Tool[] = [
  {
    name: 'Merge PDF',
    slug: 'merge-pdf',
    icon: Combine,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Join several PDFs into one',
    intro: 'Join several PDFs into one file, in the order you want.',
    status: 'live',
  },
  {
    name: 'Split PDF',
    slug: 'split-pdf',
    icon: Scissors,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Pull pages into separate files',
    intro: 'Take pages out of a PDF, or save every page as its own file.',
    status: 'live',
  },
  {
    name: 'Compress PDF',
    slug: 'compress-pdf',
    icon: Minimize2,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Make a PDF smaller to send',
    intro: 'Make a PDF smaller, or fit it under a size limit such as 200 KB.',
    status: 'live',
  },
  {
    name: 'Sign PDF',
    slug: 'sign-pdf',
    icon: Signature,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Add your signature to a page',
    intro: 'Draw, type or upload your signature, and put it on the page.',
    status: 'live',
  },
  {
    name: 'Protect PDF',
    slug: 'protect-pdf',
    icon: Lock,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Lock a PDF with a password',
    intro: 'Lock a PDF, so it only opens with your password.',
    status: 'live',
  },
  {
    name: 'Edit PDF',
    slug: 'edit-pdf',
    icon: Pencil,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Add text, marks and pictures',
    intro: 'Add text, highlights, drawings, shapes and pictures to a PDF.',
    status: 'live',
  },
  {
    name: 'Organize PDF',
    slug: 'organize-pdf',
    icon: LayoutGrid,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Reorder, rotate or delete pages',
    intro: 'Move, turn, copy or delete the pages of a PDF.',
    status: 'live',
  },
  {
    name: 'OCR PDF',
    slug: 'ocr-pdf',
    icon: ScanSearch,
    category: 'pdf',
    accepts: ['pdf'],
    description: 'Make a scan easy to search',
    intro: 'Turn a scanned PDF into one you can search and copy from. Reads English and Hindi.',
    status: 'live',
  },
  {
    name: 'Crop image',
    slug: 'crop-image',
    icon: Crop,
    category: 'image',
    accepts: ['image'],
    description: 'Trim the edges of a picture',
    intro: 'Cut off the edges of a picture, freely or to a shape such as a square.',
    status: 'live',
  },
  {
    name: 'Resize image',
    slug: 'resize-image',
    icon: Scaling,
    category: 'image',
    accepts: ['image'],
    description: 'Set an exact width and height',
    intro: 'Set the width and height of your pictures, in pixels or percent.',
    status: 'live',
  },
  {
    name: 'Compress image',
    slug: 'compress-image',
    icon: Minimize2,
    category: 'image',
    accepts: ['image'],
    description: 'Make a picture smaller to send',
    intro: 'Make pictures smaller, or fit them under a size limit such as 50 KB.',
    status: 'live',
  },
  {
    name: 'Rotate image',
    slug: 'rotate-image',
    icon: RotateCw,
    category: 'image',
    accepts: ['image'],
    description: 'Turn a picture the right way up',
    intro: 'Turn pictures the right way up, or make a mirror image.',
    status: 'live',
  },
  {
    name: 'Add watermark',
    slug: 'add-watermark',
    icon: Stamp,
    category: 'image',
    accepts: ['image'],
    description: 'Put your name on a picture',
    intro: 'Write your name or your shop on your pictures.',
    status: 'live',
  },
  {
    name: 'Edit image',
    slug: 'edit-image',
    icon: Image,
    category: 'image',
    accepts: ['image'],
    description: 'Crop, filter and adjust a photo',
    intro: 'Crop, turn and resize a photo, add a filter, or change its light and colors.',
    status: 'live',
  },
  {
    name: 'PDF to Word',
    slug: 'pdf-to-word',
    icon: FileType,
    category: 'convert',
    accepts: ['pdf'],
    description: 'Turn a PDF into an editable file',
    intro: 'Turn a PDF into a Word file you can edit.',
    status: 'live',
    onServer: true,
  },
  {
    name: 'Word to PDF',
    slug: 'word-to-pdf',
    icon: FileText,
    category: 'convert',
    accepts: [],
    description: 'Save a Word file as a PDF',
    intro: 'Turn a Word file into a PDF that looks the same everywhere.',
    status: 'live',
    onServer: true,
  },
  {
    name: 'Excel to PDF',
    slug: 'excel-to-pdf',
    icon: FileSpreadsheet,
    category: 'convert',
    accepts: [],
    description: 'Save a spreadsheet as a PDF',
    intro: 'Turn an Excel file into a PDF that is easy to send and print.',
    status: 'live',
    onServer: true,
  },
  {
    name: 'PowerPoint to PDF',
    slug: 'powerpoint-to-pdf',
    icon: Presentation,
    category: 'convert',
    accepts: [],
    description: 'Save your slides as a PDF',
    intro: 'Turn a presentation into a PDF, with one slide on each page.',
    status: 'live',
    onServer: true,
  },
  {
    name: 'PDF to JPG',
    slug: 'pdf-to-jpg',
    icon: FileImage,
    category: 'convert',
    accepts: ['pdf'],
    description: 'Save each page as a picture',
    intro: 'Save the pages of a PDF as JPG or PNG pictures.',
    status: 'live',
  },
  {
    name: 'JPG to PDF',
    slug: 'jpg-to-pdf',
    icon: Images,
    category: 'convert',
    accepts: ['image'],
    description: 'Put your pictures in one PDF',
    intro: 'Put your pictures in one PDF, in the order you want.',
    status: 'live',
  },
  {
    name: 'HEIC to JPG',
    slug: 'heic-to-jpg',
    icon: ImageDown,
    category: 'convert',
    accepts: ['heic'],
    description: 'Open iPhone photos anywhere',
    intro: 'Turn iPhone photos into JPG or PNG pictures that open everywhere.',
    status: 'live',
  },
  {
    name: 'HTML to PDF',
    slug: 'html-to-pdf',
    icon: FileCode,
    category: 'convert',
    accepts: [],
    description: 'Save a web page as a PDF',
    intro: 'Turn a web page that you saved as a file into a PDF.',
    status: 'live',
    onServer: true,
  },
  {
    name: 'Extract text',
    slug: 'extract-text',
    icon: ScanText,
    category: 'ai',
    accepts: ['pdf', 'image'],
    description: 'Copy the words out of a scan',
    intro: 'Get the words out of a photo, a screenshot or a scanned PDF. Reads English and Hindi.',
    status: 'live',
  },
  {
    name: 'Remove background',
    slug: 'remove-background',
    icon: Eraser,
    category: 'ai',
    accepts: ['image'],
    description: 'Cut out the main subject',
    intro: 'Cut the main subject out of a photo, on a clear or white background.',
    status: 'live',
  },
  {
    name: 'Upscale image',
    slug: 'upscale-image',
    icon: WandSparkles,
    category: 'ai',
    accepts: ['image'],
    description: 'Make a small picture larger',
    intro: 'Make a small picture 2 or 4 times larger, and sharper than by stretching it.',
    status: 'live',
  },
];

/** The row at the top of the home page, in order. */
const popularSlugs: readonly string[] = [
  'merge-pdf',
  'compress-pdf',
  'pdf-to-word',
  'jpg-to-pdf',
  'heic-to-jpg',
  'extract-text',
];

/** What people often do next with a finished file, most useful first. */
const nextSlugs: Record<FileKind, readonly string[]> = {
  pdf: ['compress-pdf', 'protect-pdf', 'sign-pdf', 'organize-pdf', 'merge-pdf', 'split-pdf'],
  image: ['compress-image', 'resize-image', 'crop-image', 'jpg-to-pdf', 'remove-background'],
  heic: ['heic-to-jpg'],
};
const maxNextTools = 4;

export function getTool(slug: string): Tool {
  const tool = tools.find((item) => item.slug === slug);
  if (!tool) throw new Error(`No tool has the slug "${slug}"`);
  return tool;
}

export const liveTools: readonly Tool[] = tools.filter((tool) => tool.status === 'live');

/** The live tools that upload files. */
export const serverTools: readonly Tool[] = tools.filter((tool) => tool.onServer);

/** The live tools that never upload a file. */
export const browserTools: readonly Tool[] = liveTools.filter((tool) => !tool.onServer);

/** Such as "Merge PDF and Compress PDF". */
export function listNames(list: readonly Tool[]): string {
  return new Intl.ListFormat('en-GB').format(list.map((tool) => tool.name));
}

export const popularTools: readonly Tool[] = popularSlugs.map(getTool);

/** Tools that open this kind of file, popular ones first. */
export function toolsForFile(kind: FileKind): readonly Tool[] {
  const matches = tools.filter((tool) => tool.accepts.includes(kind));
  const isPopular = (tool: Tool) => popularSlugs.includes(tool.slug);
  return [...matches.filter(isPopular), ...matches.filter((tool) => !isPopular(tool))];
}

/** Up to four tools to use next on a file that `current` made. Live ones come first. */
export function nextTools(current: Tool, kind: FileKind): readonly Tool[] {
  const others = nextSlugs[kind].map(getTool).filter((tool) => tool.slug !== current.slug);
  const isLive = (tool: Tool) => tool.status === 'live';
  return [...others.filter(isLive), ...others.filter((tool) => !isLive(tool))].slice(
    0,
    maxNextTools,
  );
}

/** Text for the top of the tool's page and its meta description. */
export function toolIntro(tool: Tool): string {
  return tool.intro ?? `${tool.description}.`;
}

/** Every live tool has a Hindi page. The others have one page, in English. */
export function toolHref(tool: Tool, language: Language = 'en'): `/${string}` {
  return language === 'hi' && tool.status === 'live' ? `/hi/${tool.slug}` : `/${tool.slug}`;
}

export function categoryHref(category: CategoryId): `/${string}` {
  return `/tools?category=${category}`;
}

export function isCategoryId(value: string | null): value is CategoryId {
  return categories.some((category) => category.id === value);
}

export function toolsInCategory(
  category: CategoryId,
  list: readonly Tool[] = tools,
): readonly Tool[] {
  return list.filter((tool) => tool.category === category);
}

/**
 * Matches tools where every word of the query starts a word in the name or description.
 * Matching word starts keeps "word" from finding "password".
 */
export function searchTools(query: string): readonly Tool[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tools.filter((tool) => {
    const words = `${tool.name} ${tool.description}`.toLowerCase().split(/[^a-z0-9]+/);
    return terms.every((term) => words.some((word) => word.startsWith(term)));
  });
}
