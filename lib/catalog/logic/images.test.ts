import { describe, expect, it } from 'vitest';

import {
  ALT_MAX,
  blobName,
  checkAltText,
  checkDecoded,
  checkStoreName,
  decodedFormat,
  expectedStoreName,
  imageBackend,
  imageTypeAccepted,
  imageUrl,
  isBlobKey,
  moveImage,
  nearestWidth,
  parseBlobName,
  parseImageWidth,
  parseSweepArgs,
  planUpload,
  resizedSize,
  sniffImage,
  SWEEP_MIN_AGE_MS,
  sweepAllowed,
  sweepCandidates,
  TYPE_MESSAGE,
  UPLOAD_MAX_BYTES,
} from './images';

const KEY = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

function bytes(...parts: (number[] | string)[]): Uint8Array {
  return new Uint8Array(
    parts.flatMap((part) =>
      typeof part === 'string'
        ? [...part].map((char) => char.charCodeAt(0))
        : part,
    ),
  );
}

describe('planUpload', () => {
  it('accepts the four photo types under the size limit', () => {
    for (const type of [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ]) {
      expect(imageTypeAccepted(type)).toBe(true);
      expect(planUpload({ type, size: UPLOAD_MAX_BYTES })).toEqual({
        ok: true,
      });
    }
  });

  it('refuses other types and photos that stay too large', () => {
    expect(imageTypeAccepted('image/gif')).toBe(false);
    expect(planUpload({ type: 'text/html', size: 10 })).toEqual({
      ok: false,
      message: TYPE_MESSAGE,
    });
    const tooLarge = planUpload({
      type: 'image/jpeg',
      size: UPLOAD_MAX_BYTES + 1,
    });
    expect(tooLarge.ok).toBe(false);
  });
});

describe('resizedSize', () => {
  it('shrinks the long edge and keeps small photos', () => {
    expect(resizedSize(4000, 3000)).toEqual({ width: 2400, height: 1800 });
    expect(resizedSize(3000, 6000)).toEqual({ width: 1200, height: 2400 });
    expect(resizedSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(resizedSize(10000, 1, 100)).toEqual({ width: 100, height: 1 });
  });
});

describe('sniffImage', () => {
  it('reads the magic bytes of each accepted format', () => {
    expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(
      sniffImage(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe('png');
    expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))).toBe('webp');
    expect(sniffImage(bytes([0, 0, 0, 0x1c], 'ftypavif'))).toBe('avif');
  });

  it('refuses everything else', () => {
    expect(sniffImage(bytes('<!DOCTYPE html>'))).toBeNull();
    expect(sniffImage(bytes([0, 0, 0, 0x1c], 'ftypavis'))).toBeNull();
    expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WAVE'))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});

describe('decoded checks', () => {
  it('maps the decoder format', () => {
    expect(decodedFormat({ format: 'heif', compression: 'av1' })).toBe('avif');
    expect(decodedFormat({ format: 'heif', compression: 'hevc' })).toBeNull();
    expect(decodedFormat({ format: 'jpeg' })).toBe('jpeg');
    expect(decodedFormat({ format: 'png' })).toBe('png');
    expect(decodedFormat({ format: 'webp' })).toBe('webp');
    expect(decodedFormat({ format: 'gif' })).toBeNull();
    expect(decodedFormat({})).toBeNull();
  });

  it('accepts a still photo of the announced format', () => {
    expect(
      checkDecoded('png', { format: 'png', width: 100, height: 50 }),
    ).toEqual({ ok: true });
  });

  it('refuses a format mismatch, animation and oversize pixels', () => {
    expect(
      checkDecoded('jpeg', { format: 'png', width: 1, height: 1 }),
    ).toEqual({ ok: false, message: TYPE_MESSAGE });
    expect(
      checkDecoded('webp', { format: 'webp', pages: 2, width: 1, height: 1 }),
    ).toMatchObject({ ok: false, message: 'Envie uma foto sem animação.' });
    expect(
      checkDecoded('png', { format: 'png', width: 8000, height: 6000 }),
    ).toMatchObject({ ok: false });
    expect(checkDecoded('png', { format: 'png' })).toMatchObject({ ok: false });
  });
});

describe('keys and widths', () => {
  it('accepts only 64 lowercase hex characters', () => {
    expect(isBlobKey(KEY)).toBe(true);
    expect(isBlobKey('A'.repeat(64))).toBe(false);
    expect(isBlobKey('a'.repeat(63))).toBe(false);
    expect(isBlobKey(`..%2F${'a'.repeat(59)}`)).toBe(false);
  });

  it('accepts only the four derivative widths', () => {
    expect(parseImageWidth('320')).toBe(320);
    expect(parseImageWidth('1600')).toBe(1600);
    expect(parseImageWidth('800')).toBeNull();
    expect(parseImageWidth('0320')).toBeNull();
    expect(parseImageWidth('1e3')).toBeNull();
    expect(parseImageWidth('')).toBeNull();
  });

  it('names and parses derivatives', () => {
    expect(blobName(KEY, 640)).toBe(`${KEY}/640.webp`);
    expect(parseBlobName(`${KEY}/640.webp`)).toEqual({ key: KEY, width: 640 });
    expect(parseBlobName(`${KEY}/641.webp`)).toBeNull();
    expect(parseBlobName(`${KEY}/640.png`)).toBeNull();
    expect(parseBlobName(`AA/640.webp`)).toBeNull();
    expect(parseBlobName(`x/${KEY}/640.webp`)).toBeNull();
  });

  it('picks the nearest derivative for a requested width', () => {
    expect(nearestWidth(16)).toBe(320);
    expect(nearestWidth(320)).toBe(320);
    expect(nearestWidth(321)).toBe(640);
    expect(nearestWidth(1080)).toBe(1600);
    expect(nearestWidth(3840)).toBe(1600);
    expect(imageUrl(KEY, 320)).toBe(`/admin/api/catalogo/imagens/${KEY}/320`);
  });
});

describe('checkAltText', () => {
  it('trims and collapses spaces', () => {
    expect(checkAltText('  Bola   azul \n')).toEqual({
      ok: true,
      value: 'Bola azul',
    });
  });

  it('refuses empty and long text', () => {
    expect(checkAltText('   ').ok).toBe(false);
    expect(checkAltText('a'.repeat(ALT_MAX + 1)).ok).toBe(false);
  });
});

describe('moveImage', () => {
  const ids = ['a', 'b', 'c'];

  it('moves to a position', () => {
    expect(moveImage(ids, 'b', 0)).toEqual(['b', 'a', 'c']);
    expect(moveImage(ids, 'b', 2)).toEqual(['a', 'c', 'b']);
    expect(moveImage(ids, 'c', 0)).toEqual(['c', 'a', 'b']);
  });

  it('returns null when nothing moves', () => {
    expect(moveImage(ids, 'a', 0)).toBeNull();
    expect(moveImage(ids, 'a', -1)).toBeNull();
    expect(moveImage(ids, 'c', 3)).toBeNull();
    expect(moveImage(ids, 'a', 1.5)).toBeNull();
    expect(moveImage(ids, 'z', 1)).toBeNull();
  });
});

describe('store names', () => {
  it('pairs each context with one store', () => {
    expect(expectedStoreName('production')).toBe('catalog-images-prod');
    expect(expectedStoreName('deploy-preview')).toBe('catalog-images-stg');
    expect(expectedStoreName(undefined)).toBe('catalog-images-stg');
  });

  it('refuses a missing or crossed store', () => {
    expect(
      checkStoreName({ context: 'production', name: 'catalog-images-prod' }),
    ).toEqual({ ok: true, name: 'catalog-images-prod' });
    expect(
      checkStoreName({ context: 'branch-deploy', name: 'catalog-images-stg' }),
    ).toEqual({ ok: true, name: 'catalog-images-stg' });
    expect(checkStoreName({ context: 'production', name: undefined })).toEqual({
      ok: false,
      message: 'CATALOG_IMAGE_STORE is not set.',
    });
    expect(
      checkStoreName({ context: 'production', name: 'catalog-images-stg' }),
    ).toMatchObject({ ok: false });
    expect(
      checkStoreName({ context: undefined, name: 'catalog-images-prod' }),
    ).toMatchObject({
      ok: false,
      message: expect.stringContaining('(none)'),
    });
  });

  it('chooses the backend', () => {
    const none = { netlify: undefined, blobsContext: false, runtime: 'local' };
    expect(imageBackend({ ...none, netlify: 'true' })).toBe('netlify');
    expect(imageBackend({ ...none, runtime: 'netlify' })).toBe('netlify');
    // A CLI deploy builds without NETLIFY; the function still has Blobs.
    expect(imageBackend({ ...none, blobsContext: true })).toBe('netlify');
    expect(imageBackend({ ...none, netlify: '' })).toBe('filesystem');
  });
});

describe('sweep', () => {
  const now = new Date('2026-12-11T12:00:00.000Z');
  const old = new Date(now.getTime() - SWEEP_MIN_AGE_MS - 1).toISOString();
  const fresh = new Date(now.getTime() - 1000).toISOString();

  it('lists old, unreferenced keys once', () => {
    expect(
      sweepCandidates({
        blobs: [
          { key: OTHER, uploadedAt: old },
          { key: OTHER, uploadedAt: old },
          { key: KEY, uploadedAt: old },
          { key: 'c'.repeat(64), uploadedAt: fresh },
          { key: 'd'.repeat(64), uploadedAt: null },
          { key: 'e'.repeat(64), uploadedAt: 'not a date' },
        ],
        referenced: new Set([KEY]),
        now,
      }),
    ).toEqual([OTHER]);
  });

  it('parses the arguments', () => {
    expect(parseSweepArgs(['--store', 'local'])).toEqual({
      ok: true,
      options: { store: 'local', remove: false },
    });
    expect(parseSweepArgs(['--store=catalog-images-stg', '--delete'])).toEqual({
      ok: true,
      options: { store: 'catalog-images-stg', remove: true },
    });
    expect(parseSweepArgs([]).ok).toBe(false);
    expect(parseSweepArgs(['--store']).ok).toBe(false);
    expect(parseSweepArgs(['--force'])).toEqual({
      ok: false,
      message: 'Unknown argument: --force',
    });
  });

  it('keeps the production store to CircleCI on main', () => {
    const prod = 'catalog-images-prod';
    expect(
      sweepAllowed({ store: 'local', circleci: undefined, branch: undefined }),
    ).toBe(true);
    expect(
      sweepAllowed({ store: prod, circleci: 'true', branch: 'main' }),
    ).toBe(true);
    expect(
      sweepAllowed({ store: prod, circleci: 'true', branch: 'feat/x' }),
    ).toBe(false);
    expect(
      sweepAllowed({ store: prod, circleci: undefined, branch: 'main' }),
    ).toBe(false);
  });
});
