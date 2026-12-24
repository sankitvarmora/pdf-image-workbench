import {
  ArrowRightLeft,
  Combine,
  Crop,
  Eraser,
  FileCode,
  FileImage,
  FileText,
  FileType,
  Image,
  ImageDown,
  Images,
  Languages,
  LayoutGrid,
  ListCollapse,
  Lock,
  Minimize2,
  Pencil,
  RotateCw,
  Scaling,
  ScanText,
  Scissors,
  Signature,
  Sparkles,
  Stamp,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';

// The one list of tools. The navbar, phone menu, footer, home grid, all-tools page
// and tool routes all read from here. Page copy (how-to and FAQ) is in tool-content.ts.

export type CategoryId = 'pdf' | 'image' | 'convert' | 'ai';

/** `planned` tools show a "not ready yet" page. Change to `live` when the tool ships. */
export type ToolStatus = 'planned' | 'live';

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
  status: ToolStatus;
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
    description: 'Read, translate and clean up',
    icon: Sparkles,
  },
];

export const tools: readonly Tool[] = [
  {
    name: 'Merge PDF',
    slug: 'merge-pdf',
    icon: Combine,
    category: 'pdf',
    description: 'Join several PDFs into one',
    intro: 'Join several PDFs into one file, in the order you want.',
    status: 'planned',
  },
  {
    name: 'Split PDF',
    slug: 'split-pdf',
    icon: Scissors,
    category: 'pdf',
    description: 'Pull pages into separate files',
    status: 'planned',
  },
  {
    name: 'Compress PDF',
    slug: 'compress-pdf',
    icon: Minimize2,
    category: 'pdf',
    description: 'Make a PDF smaller to send',
    status: 'planned',
  },
  {
    name: 'Sign PDF',
    slug: 'sign-pdf',
    icon: Signature,
    category: 'pdf',
    description: 'Add your signature to a page',
    status: 'planned',
  },
  {
    name: 'Protect PDF',
    slug: 'protect-pdf',
    icon: Lock,
    category: 'pdf',
    description: 'Lock a PDF with a password',
    status: 'planned',
  },
  {
    name: 'Edit PDF',
    slug: 'edit-pdf',
    icon: Pencil,
    category: 'pdf',
    description: 'Add text, marks and pictures',
    status: 'planned',
  },
  {
    name: 'Organize PDF',
    slug: 'organize-pdf',
    icon: LayoutGrid,
    category: 'pdf',
    description: 'Reorder, rotate or delete pages',
    status: 'planned',
  },
  {
    name: 'Crop image',
    slug: 'crop-image',
    icon: Crop,
    category: 'image',
    description: 'Trim the edges of a picture',
    status: 'planned',
  },
  {
    name: 'Resize image',
    slug: 'resize-image',
    icon: Scaling,
    category: 'image',
    description: 'Set an exact width and height',
    status: 'planned',
  },
  {
    name: 'Compress image',
    slug: 'compress-image',
    icon: Minimize2,
    category: 'image',
    description: 'Make a picture smaller to send',
    status: 'planned',
  },
  {
    name: 'Rotate image',
    slug: 'rotate-image',
    icon: RotateCw,
    category: 'image',
    description: 'Turn a picture the right way up',
    status: 'planned',
  },
  {
    name: 'Add watermark',
    slug: 'add-watermark',
    icon: Stamp,
    category: 'image',
    description: 'Put your name on a picture',
    status: 'planned',
  },
  {
    name: 'Edit image',
    slug: 'edit-image',
    icon: Image,
    category: 'image',
    description: 'Crop, filter and adjust a photo',
    status: 'planned',
  },
  {
    name: 'PDF to Word',
    slug: 'pdf-to-word',
    icon: FileType,
    category: 'convert',
    description: 'Turn a PDF into an editable file',
    status: 'planned',
  },
  {
    name: 'PDF to JPG',
    slug: 'pdf-to-jpg',
    icon: FileImage,
    category: 'convert',
    description: 'Save each page as a picture',
    status: 'planned',
  },
  {
    name: 'JPG to PDF',
    slug: 'jpg-to-pdf',
    icon: Images,
    category: 'convert',
    description: 'Put your pictures in one PDF',
    status: 'planned',
  },
  {
    name: 'HEIC to JPG',
    slug: 'heic-to-jpg',
    icon: ImageDown,
    category: 'convert',
    description: 'Open iPhone photos anywhere',
    status: 'planned',
  },
  {
    name: 'HTML to PDF',
    slug: 'html-to-pdf',
    icon: FileCode,
    category: 'convert',
    description: 'Save a web page as a PDF',
    status: 'planned',
  },
  {
    name: 'Extract text',
    slug: 'extract-text',
    icon: ScanText,
    category: 'ai',
    description: 'Copy the words out of a scan',
    status: 'planned',
  },
  {
    name: 'Summarize PDF',
    slug: 'summarize-pdf',
    icon: ListCollapse,
    category: 'ai',
    description: 'Get the main points quickly',
    status: 'planned',
  },
  {
    name: 'Remove background',
    slug: 'remove-background',
    icon: Eraser,
    category: 'ai',
    description: 'Cut out the main subject',
    status: 'planned',
  },
  {
    name: 'Translate PDF',
    slug: 'translate-pdf',
    icon: Languages,
    category: 'ai',
    description: 'Read a PDF in your language',
    status: 'planned',
  },
  {
    name: 'Upscale image',
    slug: 'upscale-image',
    icon: WandSparkles,
    category: 'ai',
    description: 'Make a small picture larger',
    status: 'planned',
  },
];

export function getTool(slug: string): Tool {
  const tool = tools.find((item) => item.slug === slug);
  if (!tool) throw new Error(`No tool has the slug "${slug}"`);
  return tool;
}

/** Text for the top of the tool's page and its meta description. */
export function toolIntro(tool: Tool): string {
  return tool.intro ?? `${tool.description}.`;
}

export function toolHref(tool: Tool): `/${string}` {
  return `/${tool.slug}`;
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
