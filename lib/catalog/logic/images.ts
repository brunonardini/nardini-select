/**
 * Product photo rules. The browser resizes before sending and the server
 * checks everything again: neither side trusts the other.
 */

export const IMAGE_LIMIT = 12;

/** Largest photo the route accepts, after the browser resize. */
export const UPLOAD_MAX_BYTES = 4.5 * 1024 * 1024;

/** Room for the other form fields around the photo. */
export const UPLOAD_BODY_MAX_BYTES = UPLOAD_MAX_BYTES + 64 * 1024;

/** Long edge of the photo the browser sends. */
export const RESIZE_LONG_EDGE = 2400;

/** Decoded size `sharp` accepts, against decompression bombs. */
export const MAX_INPUT_PIXELS = 40_000_000;

/** WebP derivatives written for every photo, never upscaled. */
export const IMAGE_WIDTHS = [320, 640, 1024, 1600] as const;

export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

export const LARGEST_WIDTH: ImageWidth = 1600;

export const ALT_MAX = 200;

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'avif';

export const TYPE_MESSAGE = 'Envie uma foto em JPEG, PNG, WebP ou AVIF.';
export const SIZE_MESSAGE =
  'A foto passa de 4,5 MB mesmo reduzida. Envie uma foto menor.';
export const LIMIT_MESSAGE = `Este produto já tem ${IMAGE_LIMIT} imagens. Remova uma antes de enviar outra.`;
const ALT_MESSAGE = `Descreva a foto em até ${ALT_MAX} caracteres, para quem não pode vê-la.`;

type Plan = { ok: true } | { ok: false; message: string };

export function imageTypeAccepted(type: string): boolean {
  return (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type);
}

/**
 * Whether the browser may send a photo: `type` is the picked file's type
 * and `size` the bytes after the resize.
 */
export function planUpload(file: { type: string; size: number }): Plan {
  if (!imageTypeAccepted(file.type))
    return { ok: false, message: TYPE_MESSAGE };
  if (file.size > UPLOAD_MAX_BYTES) return { ok: false, message: SIZE_MESSAGE };
  return { ok: true };
}

/** Size in pixels that fits the long edge, keeping the proportion. */
export function resizedSize(
  width: number,
  height: number,
  longEdge = RESIZE_LONG_EDGE,
): { width: number; height: number } {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** The format the first bytes announce, whatever the file name says. */
export function sniffImage(bytes: Uint8Array): ImageFormat | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (byte, index) => bytes[index] === byte,
    )
  ) {
    return 'png';
  }
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return 'webp';
  }
  // ISO-BMFF: size, `ftyp`, then the major brand. `avis` is a sequence.
  if (ascii(bytes, 4, 4) === 'ftyp' && ascii(bytes, 8, 4) === 'avif') {
    return 'avif';
  }
  return null;
}

/** `sharp` reports AVIF as `heif` with the `av1` compression. */
export function decodedFormat(metadata: {
  format?: string;
  compression?: string;
}): ImageFormat | null {
  if (metadata.format === 'heif') {
    return metadata.compression === 'av1' ? 'avif' : null;
  }
  return metadata.format === 'jpeg' ||
    metadata.format === 'png' ||
    metadata.format === 'webp'
    ? metadata.format
    : null;
}

/** What `sharp` read from the photo, checked before any resize. */
export function checkDecoded(
  sniffed: ImageFormat,
  metadata: {
    format?: string;
    compression?: string;
    pages?: number;
    width?: number;
    height?: number;
  },
): Plan {
  if (decodedFormat(metadata) !== sniffed) {
    return { ok: false, message: TYPE_MESSAGE };
  }
  if ((metadata.pages ?? 1) > 1) {
    return { ok: false, message: 'Envie uma foto sem animação.' };
  }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width < 1 || height < 1 || width * height > MAX_INPUT_PIXELS) {
    return {
      ok: false,
      message: 'A foto é grande demais para processar. Envie uma foto menor.',
    };
  }
  return { ok: true };
}

/** Blob keys are the SHA-256 of the 1600px file, in lowercase hex. */
export function isBlobKey(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}

export function parseImageWidth(value: string): ImageWidth | null {
  if (!/^[1-9][0-9]{2,3}$/.test(value)) return null;
  const width = Number(value);
  return (IMAGE_WIDTHS as readonly number[]).includes(width)
    ? (width as ImageWidth)
    : null;
}

/** The store name of one derivative. */
export function blobName(key: string, width: ImageWidth): string {
  return `${key}/${width}.webp`;
}

/** Splits a store name back into key and width; null for anything else. */
export function parseBlobName(
  name: string,
): { key: string; width: ImageWidth } | null {
  const match = /^([^/]+)\/([^/]+)\.webp$/.exec(name);
  if (!match || !isBlobKey(match[1])) return null;
  const width = parseImageWidth(match[2]);
  return width ? { key: match[1], width } : null;
}

/** The smallest derivative at least as wide as asked, else the largest. */
export function nearestWidth(requested: number): ImageWidth {
  return IMAGE_WIDTHS.find((width) => width >= requested) ?? LARGEST_WIDTH;
}

export function imageUrl(key: string, width: ImageWidth): string {
  return `/admin/api/catalogo/imagens/${key}/${width}`;
}

export function checkAltText(
  value: string,
): { ok: true; value: string } | { ok: false; message: string } {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length === 0 || text.length > ALT_MAX) {
    return { ok: false, message: ALT_MESSAGE };
  }
  return { ok: true, value: text };
}

/**
 * The new order of image ids with `id` at the zero-based `position`, or
 * null when nothing moves. Position 0 is the main photo.
 */
export function moveImage(
  ids: readonly string[],
  id: string,
  position: number,
): string[] | null {
  const from = ids.indexOf(id);
  if (from < 0 || !Number.isInteger(position)) return null;
  if (position < 0 || position >= ids.length || position === from) {
    return null;
  }
  const next = ids.filter((item) => item !== id);
  next.splice(position, 0, id);
  return next;
}

/** The store each Netlify context must use, so data never crosses. */
export function expectedStoreName(context: string | undefined): string {
  return context === 'production'
    ? 'catalog-images-prod'
    : 'catalog-images-stg';
}

export function checkStoreName(input: {
  context: string | undefined;
  name: string | undefined;
}): { ok: true; name: string } | { ok: false; message: string } {
  const expected = expectedStoreName(input.context);
  if (!input.name) {
    return { ok: false, message: 'CATALOG_IMAGE_STORE is not set.' };
  }
  if (input.name !== expected) {
    return {
      ok: false,
      message: `CATALOG_IMAGE_STORE is ${input.name}, but context ${input.context ?? '(none)'} must use ${expected}.`,
    };
  }
  return { ok: true, name: input.name };
}

/**
 * Netlify Blobs on Netlify, a local directory everywhere else. Any one
 * Netlify signal wins: `NETLIFY` at run time, the Blobs context Netlify
 * gives each function, or the build flag next.config.ts inlines.
 */
export function imageBackend(input: {
  netlify: string | undefined;
  blobsContext: boolean;
  runtime: string | undefined;
}): 'netlify' | 'filesystem' {
  return input.netlify || input.blobsContext || input.runtime === 'netlify'
    ? 'netlify'
    : 'filesystem';
}

export const SWEEP_MIN_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Keys no row references, written more than a day ago. A key without a
 * known upload time is kept: it may belong to an upload in progress.
 */
export function sweepCandidates(input: {
  blobs: readonly { key: string; uploadedAt: string | null }[];
  referenced: ReadonlySet<string>;
  now: Date;
}): string[] {
  const cutoff = input.now.getTime() - SWEEP_MIN_AGE_MS;
  const keys = new Set<string>();
  for (const blob of input.blobs) {
    if (input.referenced.has(blob.key) || !blob.uploadedAt) continue;
    const time = Date.parse(blob.uploadedAt);
    if (!Number.isNaN(time) && time < cutoff) keys.add(blob.key);
  }
  return [...keys].sort();
}

export type SweepOptions = { store: string; remove: boolean };

/** `--store <name>` is required; `--delete` turns the dry run off. */
export function parseSweepArgs(
  args: readonly string[],
): { ok: true; options: SweepOptions } | { ok: false; message: string } {
  let store: string | null = null;
  let remove = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--delete') remove = true;
    else if (arg === '--store') {
      store = args[index + 1] ?? null;
      index += 1;
    } else if (arg.startsWith('--store=')) store = arg.slice(8);
    else return { ok: false, message: `Unknown argument: ${arg}` };
  }
  if (!store) {
    return {
      ok: false,
      message:
        'Usage: npm run catalog:sweep -- --store <name|local> [--delete]',
    };
  }
  return { ok: true, options: { store, remove } };
}

/** The production store is swept only from CircleCI on `main`. */
export function sweepAllowed(input: {
  store: string;
  circleci: string | undefined;
  branch: string | undefined;
}): boolean {
  if (input.store !== 'catalog-images-prod') return true;
  return input.circleci === 'true' && input.branch === 'main';
}
