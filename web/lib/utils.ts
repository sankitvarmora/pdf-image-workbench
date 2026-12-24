import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge must know our custom names. Otherwise it reads `text-label` as a
// color and drops it when a real text color follows.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'display',
        'h1',
        'h2',
        'h3',
        'title',
        'h4',
        'body-lg',
        'body',
        'label',
        'small',
        'caption',
      ],
      font: ['heading', 'sans'],
      shadow: ['overlay', 'drag'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
