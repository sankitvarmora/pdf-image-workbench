// Shrinks a picture to a preview. Answers each file with a Blob, or with nothing if the
// picture is damaged.

/** Twice the size on the page, so it's sharp on phones. */
const maxWidth = 400;
const maxHeight = 300;

self.onmessage = async ({ data }: MessageEvent<File>) => {
  self.postMessage(await makePreview(data).catch(() => undefined));
};

async function makePreview(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / picture.width, maxHeight / picture.height);
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(picture.width * scale)),
    Math.max(1, Math.round(picture.height * scale)),
  );
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.convertToBlob();
}
