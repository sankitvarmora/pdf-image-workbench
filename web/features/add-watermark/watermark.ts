export interface WatermarkSettings {
  text: string;
  place: 'repeat' | 'center' | 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  size: 'small' | 'medium' | 'large';
  color: 'white' | 'black';
  isFaint: boolean;
}

export interface Mark {
  x: number;
  y: number;
}

/** The share of the picture's shorter side that one line of text is high. */
const textHeight = { small: 0.04, medium: 0.07, large: 0.12 };
/** The most of the picture's width that the text may fill. */
const maxShare = 0.9;
export const tilt = -Math.PI / 6;

/** How high the text is, in pixels. `widthAt100` is how wide it is at 100 pixels high. */
export function fontSize(
  { width, height }: { width: number; height: number },
  size: WatermarkSettings['size'],
  widthAt100: number,
): number {
  const wanted = Math.min(width, height) * textHeight[size];
  return Math.max(1, Math.min(wanted, ((width * maxShare) / widthAt100) * 100));
}

/** Where the middle of each text goes. */
export function markPlaces(
  picture: { width: number; height: number },
  text: { width: number; height: number },
  place: WatermarkSettings['place'],
): Mark[] {
  const { width, height } = picture;
  if (place === 'center') return [{ x: width / 2, y: height / 2 }];
  if (place !== 'repeat') {
    const gap = Math.min(width, height) * 0.03;
    const [vertical, horizontal] = place.split('-');
    return [
      {
        x: horizontal === 'left' ? gap + text.width / 2 : width - gap - text.width / 2,
        y: vertical === 'top' ? gap + text.height / 2 : height - gap - text.height / 2,
      },
    ];
  }
  // Rows of tilted text, every second one moved by half. They start outside the picture.
  const stepX = text.width + text.height * 3;
  const stepY = Math.max(text.width * 0.6, text.height * 3.5);
  const marks: Mark[] = [];
  for (let row = 0, y = stepY / 2; y < height + stepY; row += 1, y += stepY) {
    for (let x = row % 2 === 0 ? stepX / 2 : 0; x < width + stepX / 2; x += stepX) {
      marks.push({ x, y });
    }
  }
  return marks;
}
