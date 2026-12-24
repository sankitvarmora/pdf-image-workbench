import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('keeps a design-system font size next to a text color', () => {
    expect(cn('text-label', 'text-on-primary')).toBe('text-label text-on-primary');
  });

  it('lets the later font size, color and shadow win', () => {
    expect(cn('text-label text-ink', 'text-body text-primary')).toBe('text-body text-primary');
    expect(cn('shadow-overlay', 'shadow-drag')).toBe('shadow-drag');
  });
});
