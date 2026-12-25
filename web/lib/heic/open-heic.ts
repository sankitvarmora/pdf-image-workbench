import { ToolError } from '@/lib/tool-job';
import { readHeic, type HeicPicture } from './read-heic';

// Opens HEIC photos with what the device has. Only for Web Workers. Safari opens them like any
// picture. Other browsers don't, but most devices have a chip that plays HEVC video, and a HEIC
// is made of its frames. We have no decoder of our own: see docs/ARCHITECTURE.md, ADR-4.

/** Opens a photo the right way up. Close it after use. */
export async function openHeic(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch {
    // Not Safari, or damaged.
  }
  let picture: HeicPicture;
  try {
    picture = readHeic(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new ToolError(
      `${file.name} can't be opened. It may be damaged, or another type of file than its name says.`,
    );
  }
  return decode(picture, file.name);
}

const cantDecode = () =>
  new ToolError(
    'This browser can’t open HEIC photos on this device. On an iPhone, iPad or Mac, open this page in Safari. On a computer or Android phone, try Chrome.',
  );

async function decode(picture: HeicPicture, name: string): Promise<ImageBitmap> {
  const { codec, description, tile, tiles, columns, width, height } = picture;
  if (typeof VideoDecoder === 'undefined') throw cantDecode();
  const settings: VideoDecoderConfig = {
    codec,
    description,
    codedWidth: tile.width,
    codedHeight: tile.height,
  };
  const support = await VideoDecoder.isConfigSupported(settings).catch(() => undefined);
  if (!support?.supported) throw cantDecode();

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new ToolError(`${name} is too large for this device. Try a computer.`);
  let drawn = 0;
  let problem: unknown;
  const decoder = new VideoDecoder({
    output(frame) {
      const x = (frame.timestamp % columns) * tile.width;
      const y = Math.floor(frame.timestamp / columns) * tile.height;
      context.drawImage(frame, x, y);
      frame.close();
      drawn += 1;
    },
    error(error) {
      problem = error;
    },
  });
  try {
    decoder.configure(settings);
    // Not a time, but the number of the tile.
    tiles.forEach((data, timestamp) =>
      decoder.decode(new EncodedVideoChunk({ type: 'key', timestamp, data })),
    );
    await decoder.flush();
  } catch (error) {
    problem ??= error;
  } finally {
    if (decoder.state !== 'closed') decoder.close();
  }
  if (problem || drawn !== tiles.length) {
    canvas.width = 0;
    throw new ToolError(`${name} couldn’t be read by this device. Try it on another one.`);
  }
  return turn(canvas, picture.changes);
}

/** Turns the photo the way up that the phone noted. */
function turn(canvas: OffscreenCanvas, changes: HeicPicture['changes']): ImageBitmap {
  let current = canvas;
  for (const change of changes) {
    if (change.type === 'turn' && change.degrees === 0) continue;
    const { width, height } = current;
    const isOnSide = change.type === 'turn' && change.degrees % 180 !== 0;
    const next = new OffscreenCanvas(isOnSide ? height : width, isOnSide ? width : height);
    const context = next.getContext('2d');
    if (!context) throw new ToolError('This photo is too large for this device. Try a computer.');
    context.translate(next.width / 2, next.height / 2);
    if (change.type === 'turn') context.rotate((-change.degrees * Math.PI) / 180);
    else if (change.sides === 'left') context.scale(-1, 1);
    else context.scale(1, -1);
    context.drawImage(current, -width / 2, -height / 2);
    current.width = 0;
    current = next;
  }
  return current.transferToImageBitmap();
}
