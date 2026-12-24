import type { CategoryId } from '@/lib/tools';

// Full class names, because Tailwind can't find names built from pieces.
export const categoryClasses: Record<
  CategoryId,
  { fill: string; text: string; row: string; card: string }
> = {
  pdf: {
    fill: 'bg-pdf',
    text: 'text-pdf',
    row: 'hover:bg-pdf-tint active:bg-pdf-tint-strong',
    card: 'hover:border-pdf hover:bg-pdf-tint hover:inset-ring-pdf active:bg-pdf-tint-strong',
  },
  image: {
    fill: 'bg-image',
    text: 'text-image',
    row: 'hover:bg-image-tint active:bg-image-tint-strong',
    card: 'hover:border-image hover:bg-image-tint hover:inset-ring-image active:bg-image-tint-strong',
  },
  convert: {
    fill: 'bg-convert',
    text: 'text-convert',
    row: 'hover:bg-convert-tint active:bg-convert-tint-strong',
    card: 'hover:border-convert hover:bg-convert-tint hover:inset-ring-convert active:bg-convert-tint-strong',
  },
  ai: {
    fill: 'bg-ai',
    text: 'text-ai',
    row: 'hover:bg-ai-tint active:bg-ai-tint-strong',
    card: 'hover:border-ai hover:bg-ai-tint hover:inset-ring-ai active:bg-ai-tint-strong',
  },
};
