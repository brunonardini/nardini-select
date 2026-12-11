import { RESIZE_LONG_EDGE, resizedSize } from '@/lib/catalog/logic/images';

/**
 * Runs in the browser: turns the photo upright, fits its long edge in
 * 2400px and encodes JPEG, so phone photos fit the function request limit.
 * The server decodes and checks the result again.
 */
export async function resizeImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  });
  try {
    const size = resizedSize(bitmap.width, bitmap.height, RESIZE_LONG_EDGE);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D is not available.');
    // JPEG has no transparency: a transparent PNG gets a white background.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size.width, size.height);
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error('The photo was not encoded.')),
        'image/jpeg',
        0.9,
      );
    });
  } finally {
    bitmap.close();
  }
}
