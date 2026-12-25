import type { Frame } from '@/features/edit-image/crop';

// What people put on the pages of a PDF. Places and sizes are in points, from the top left of the
// page as it is shown, so they don't depend on the zoom or on how the page is turned in the file.

interface BaseItem extends Frame {
  id: string;
  /** Counted from 0. */
  page: number;
}

export interface TextItem extends BaseItem {
  type: 'text';
  text: string;
  /** Height of the letters. The size of the box follows from it. */
  size: number;
  color: string;
}

export interface MarkerItem extends BaseItem {
  type: 'marker';
  color: string;
}

export interface ShapeItem extends BaseItem {
  type: 'shape';
  shape: 'rectangle' | 'ellipse' | 'line' | 'arrow';
  color: string;
  /** Of the line. */
  thickness: number;
  /** For a line or arrow that doesn't go from the top left to the bottom right. */
  flipX?: boolean;
  flipY?: boolean;
}

export type Point = readonly [x: number, y: number];

/** Freehand lines, or a signature. The points go from 0 to 1 inside the box. */
export interface InkItem extends BaseItem {
  type: 'ink';
  strokes: readonly (readonly Point[])[];
  color: string;
  thickness: number;
  label: 'Drawing' | 'Signature' | 'Initials' | 'Tick';
}

export interface PictureItem extends BaseItem {
  type: 'picture';
  /** A JPG or PNG. */
  picture: Blob;
  label: 'Picture' | 'Signature' | 'Initials';
}

export type PageItem = TextItem | MarkerItem | ShapeItem | InkItem | PictureItem;
/** An item that has no place yet. `Omit` on its own would lose which type has which fields. */
export type NewItem = PageItem extends infer Item
  ? Item extends PageItem
    ? Omit<Item, 'id'>
    : never
  : never;

export interface PageItems {
  items: readonly PageItem[];
}

export const noItems: PageItems = { items: [] };

/** Colors of ink on paper. They're part of the file, so they stay the same in dark mode. */
export const inkColors: readonly { name: string; value: string }[] = [
  { name: 'Black', value: '#0d1017' },
  { name: 'Blue', value: '#1a35e0' },
  { name: 'Red', value: '#c41a1a' },
  { name: 'Green', value: '#1d7a34' },
  { name: 'Brown', value: '#a8470a' },
];
export const markerColors: readonly { name: string; value: string }[] = [
  { name: 'Yellow', value: '#ddf45b' },
  { name: 'Pink', value: '#ffb3d1' },
  { name: 'Light blue', value: '#a8dcff' },
  { name: 'Orange', value: '#ffd08a' },
];

/** Space between lines of text, and where the letters stand in a line, in shares of the size. */
export const lineHeight = 1.2;
export const baseline = 0.947;
/** Looks like Helvetica in the file, on every computer. */
export const textFont = 'Helvetica, Arial, "Liberation Sans", sans-serif';

export const smallestItem = 6;
export const minTextSize = 6;
export const maxTextSize = 96;

let context: CanvasRenderingContext2D | null | undefined;

/** How large the box around a text is. */
export function measureText(text: string, size: number): { width: number; height: number } {
  context ??= document.createElement('canvas').getContext('2d');
  const lines = text.split('\n');
  if (!context) return { width: size * lines[0].length * 0.6, height: size * lineHeight };
  context.font = `100px ${textFont}`;
  const widths = lines.map((line) => context?.measureText(line).width ?? 0);
  return {
    width: Math.max(size / 2, (Math.max(...widths) * size) / 100),
    height: lines.length * size * lineHeight,
  };
}

/** What an item is called in lists and by screen readers. */
export function itemLabel(item: PageItem): string {
  switch (item.type) {
    case 'text':
      return item.text.trim() || 'Empty text';
    case 'marker':
      return 'Highlight';
    case 'shape':
      return { rectangle: 'Rectangle', ellipse: 'Ellipse', line: 'Line', arrow: 'Arrow' }[
        item.shape
      ];
    default:
      return item.label;
  }
}

/** Keeps the shape while it's pulled at a corner, so nothing looks squeezed. */
export const keepsShape = (item: PageItem) =>
  item.type === 'picture' || item.type === 'text' || item.type === 'ink';

/** Changes the size and place. A text also gets larger letters. */
export function resizeItem(item: PageItem, frame: Frame): PageItem {
  if (item.type !== 'text') return { ...item, ...frame };
  const size = Math.min(
    maxTextSize,
    Math.max(minTextSize, Math.round((item.size * frame.height) / item.height)),
  );
  return { ...item, x: frame.x, y: frame.y, size, ...measureText(item.text, size) };
}

export type Command =
  | readonly ['M' | 'L', number, number]
  | readonly ['C', number, number, number, number, number, number];

/** A smooth line through the points, for SVG and PDF alike. */
export function smoothLine(points: readonly Point[]): Command[] {
  if (points.length === 0) return [];
  const [first, ...rest] = points;
  // A tap is a dot: a line without a length, with round ends.
  if (rest.length === 0) {
    return [
      ['M', first[0], first[1]],
      ['L', first[0], first[1]],
    ];
  }
  const commands: Command[] = [['M', first[0], first[1]]];
  let from = first;
  rest.forEach((point, index) => {
    const next = rest[index + 1];
    // Each point pulls the line towards it, and the line passes halfway to the next.
    const to: Point = next ? [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2] : point;
    commands.push([
      'C',
      from[0] + ((point[0] - from[0]) * 2) / 3,
      from[1] + ((point[1] - from[1]) * 2) / 3,
      to[0] + ((point[0] - to[0]) * 2) / 3,
      to[1] + ((point[1] - to[1]) * 2) / 3,
      to[0],
      to[1],
    ]);
    from = to;
  });
  return commands;
}

/** The lines of an item, inside a box that starts at 0, 0. */
export function itemPath(item: InkItem | ShapeItem): Command[] {
  const { width, height } = item;
  if (item.type === 'ink') {
    return item.strokes.flatMap((stroke) =>
      smoothLine(stroke.map(([x, y]) => [x * width, y * height])),
    );
  }
  if (item.shape === 'rectangle') {
    return [
      ['M', 0, 0],
      ['L', width, 0],
      ['L', width, height],
      ['L', 0, height],
      ['L', 0, 0],
      // Once more along the first side, so the last corner is sharp too.
      ['L', width, 0],
    ];
  }
  if (item.shape === 'ellipse') return ellipse(width / 2, height / 2);

  const start: Point = [item.flipX ? width : 0, item.flipY ? height : 0];
  const end: Point = [item.flipX ? 0 : width, item.flipY ? 0 : height];
  const line: Command[] = [
    ['M', ...start],
    ['L', ...end],
  ];
  if (item.shape === 'line') return line;
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  const length = Math.min(Math.hypot(width, height) / 2, 8 + item.thickness * 3);
  const wing = (side: 1 | -1): Point => [
    end[0] - length * Math.cos(angle + (side * Math.PI) / 7),
    end[1] - length * Math.sin(angle + (side * Math.PI) / 7),
  ];
  return [...line, ['M', ...wing(1)], ['L', ...end], ['L', ...wing(-1)]];
}

function ellipse(rx: number, ry: number): Command[] {
  // How far the handles of a curve are, so that four of them make a circle.
  const k = 0.5523;
  const at = (x: number, y: number): Point => [rx + x * rx, ry + y * ry];
  const curve = (a: Point, b: Point, c: Point): Command => ['C', ...a, ...b, ...c];
  return [
    ['M', ...at(1, 0)],
    curve(at(1, k), at(k, 1), at(0, 1)),
    curve(at(-k, 1), at(-1, k), at(-1, 0)),
    curve(at(-1, -k), at(-k, -1), at(0, -1)),
    curve(at(k, -1), at(1, -k), at(1, 0)),
  ];
}

export const toSvgPath = (commands: readonly Command[]) =>
  commands.map(([name, ...values]) => name + values.map((value) => +value.toFixed(2)).join(' ')).join(''); // prettier-ignore

/** Turns points on the page into an item that is as large as its line. */
export function inkFrom(strokes: readonly (readonly Point[])[]): {
  frame: Frame;
  strokes: InkItem['strokes'];
} {
  const all = strokes.flat();
  const x = Math.min(...all.map((point) => point[0]));
  const y = Math.min(...all.map((point) => point[1]));
  // Never 0, because the points are divided by it.
  const width = Math.max(1, ...all.map((point) => point[0] - x));
  const height = Math.max(1, ...all.map((point) => point[1] - y));
  return {
    frame: { x, y, width, height },
    strokes: strokes.map((stroke) =>
      stroke.map(([px, py]) => [(px - x) / width, (py - y) / height] as const),
    ),
  };
}

/** A tick, for forms. */
export const tickStrokes: InkItem['strokes'] = [
  [
    [0, 0.55],
    [0.36, 0.95],
    [0.36, 0.95],
    [1, 0],
  ],
];
