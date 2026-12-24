import { describe, expect, it } from 'vitest';
import { sitePages } from './site';
import { toolContent } from './tool-content';
import {
  categories,
  getTool,
  nextTools,
  searchTools,
  tools,
  toolsForFile,
  toolsInCategory,
} from './tools';

describe('tools registry', () => {
  it('has unique slugs that never clash with a site page', () => {
    const slugs = [...tools.map((tool) => tool.slug), ...sitePages.map((page) => page.slug)];
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('keeps descriptions short enough for one line', () => {
    for (const tool of tools) expect(tool.description.length, tool.name).toBeLessThan(34);
  });

  it('puts every tool in a listed category', () => {
    const grouped = categories.flatMap((category) => toolsInCategory(category.id));
    expect(grouped).toHaveLength(tools.length);
  });
});

describe('tool content', () => {
  it('belongs to a listed tool', () => {
    const slugs = tools.map((tool) => tool.slug);
    for (const slug of Object.keys(toolContent)) expect(slugs).toContain(slug);
  });

  it('exists for every live tool', () => {
    for (const tool of tools.filter((item) => item.status === 'live')) {
      expect(toolContent[tool.slug], tool.name).toBeDefined();
    }
  });
});

describe('toolsForFile', () => {
  it('suggests only tools that open the file, popular ones first', () => {
    expect(toolsForFile('pdf')[0].name).toBe('Merge PDF');
    expect(toolsForFile('image')[0].name).toBe('JPG to PDF');
    expect(toolsForFile('heic').map((tool) => tool.name)).toEqual(['HEIC to JPG']);
  });
});

describe('nextTools', () => {
  it.each(['pdf', 'image'] as const)('suggests four other tools that open a %s', (kind) => {
    for (const current of tools) {
      const next = nextTools(current, kind);
      expect(next).toHaveLength(4);
      expect(next).not.toContain(current);
      for (const tool of next) expect(tool.accepts, tool.name).toContain(kind);
    }
  });

  it('puts live tools first', () => {
    const next = nextTools(getTool('compress-pdf'), 'pdf');
    const statuses = next.map((tool) => tool.status);
    expect(statuses).toEqual([...statuses].sort());
    expect(next[0].status).toBe('live');
  });
});

describe('searchTools', () => {
  const names = (query: string) => searchTools(query).map((tool) => tool.name);

  it('ignores case, spaces and word order', () => {
    expect(names('  WORD pdf ')).toEqual(['PDF to Word', 'Word to PDF']);
  });

  it('returns everything for an empty query and nothing for no match', () => {
    expect(searchTools(' ')).toHaveLength(tools.length);
    expect(searchTools('calendar')).toHaveLength(0);
  });
});
