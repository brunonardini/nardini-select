import 'server-only';

import { createHash } from 'node:crypto';

import sharp, { type Metadata } from 'sharp';

import {
  checkDecoded,
  IMAGE_WIDTHS,
  LARGEST_WIDTH,
  MAX_INPUT_PIXELS,
  sniffImage,
  TYPE_MESSAGE,
  type ImageWidth,
} from '@/lib/catalog/logic/images';

export type ProcessedImage = {
  key: string;
  width: number;
  height: number;
  files: Map<ImageWidth, Uint8Array<ArrayBuffer>>;
};

const UNREADABLE = 'Não foi possível ler a foto. Envie outro arquivo.';

let configured = false;

/** One photo at a time, and no decoded pixels kept between requests. */
function configure() {
  if (configured) return;
  sharp.cache(false);
  sharp.concurrency(1);
  configured = true;
}

const INPUT = {
  limitInputPixels: MAX_INPUT_PIXELS,
  failOn: 'error',
  pages: 1,
  animated: false,
} as const;

/**
 * Checks the bytes, decodes them and writes the WebP derivatives. Every
 * piece of metadata (EXIF, GPS, ICC comments) is dropped, after the photo
 * is turned upright. The key is the SHA-256 of the largest derivative.
 */
export async function processImage(
  bytes: Uint8Array,
): Promise<
  { ok: true; image: ProcessedImage } | { ok: false; message: string }
> {
  const sniffed = sniffImage(bytes);
  if (!sniffed) return { ok: false, message: TYPE_MESSAGE };
  configure();

  let metadata: Metadata;
  try {
    metadata = await sharp(bytes, INPUT).metadata();
  } catch {
    return { ok: false, message: UNREADABLE };
  }
  const decoded = checkDecoded(sniffed, metadata);
  if (!decoded.ok) return decoded;

  try {
    const base = sharp(bytes, INPUT).rotate();
    const files = new Map<ImageWidth, Uint8Array<ArrayBuffer>>();
    let size = { width: 0, height: 0 };
    for (const width of IMAGE_WIDTHS) {
      const { data, info } = await base
        .clone()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      files.set(width, new Uint8Array(data));
      if (width === LARGEST_WIDTH) {
        size = { width: info.width, height: info.height };
      }
    }
    const largest = files.get(LARGEST_WIDTH) as Uint8Array<ArrayBuffer>;
    const key = createHash('sha256').update(largest).digest('hex');
    return { ok: true, image: { key, ...size, files } };
  } catch {
    return { ok: false, message: UNREADABLE };
  }
}
