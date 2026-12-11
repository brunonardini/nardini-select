// @vitest-environment node
import { mkdtemp, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ImageWidth } from '../logic/images';

import {
  createImageStore,
  filesystemImageStore,
  filesystemPath,
  ImageStoreConfigError,
  netlifyImageStore,
} from './image-store';

const KEY = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

function files(): Map<ImageWidth, Uint8Array<ArrayBuffer>> {
  return new Map(
    ([320, 640, 1024, 1600] as const).map((width) => [
      width,
      new Uint8Array([width % 256]),
    ]),
  );
}

/** An in-memory stand-in for a Netlify Blobs store. */
function fakeBlobs() {
  const data = new Map<
    string,
    { bytes: Uint8Array; metadata: Record<string, unknown> }
  >();
  const client = {
    async set(
      key: string,
      blob: Blob,
      options?: { metadata?: Record<string, unknown> },
    ) {
      data.set(key, {
        bytes: new Uint8Array(await blob.arrayBuffer()),
        metadata: options?.metadata ?? {},
      });
      return { modified: true };
    },
    async get(key: string) {
      const entry = data.get(key);
      return entry ? entry.bytes.slice().buffer : null;
    },
    list() {
      return (async function* () {
        yield {
          blobs: [...data.keys()].map((key) => ({ key, etag: 'e' })),
          directories: [],
        };
      })();
    },
    async getMetadata(key: string) {
      const entry = data.get(key);
      return entry ? { etag: 'e', metadata: entry.metadata } : null;
    },
    async delete(key: string) {
      data.delete(key);
    },
  };
  return { data, client: client as never };
}

describe('filesystemPath', () => {
  const root = path.resolve('/srv/images');

  it('builds the path from a checked key and width', () => {
    expect(filesystemPath(root, KEY, 640)).toBe(
      path.join(root, KEY, '640.webp'),
    );
  });

  it('refuses traversal, encoded slashes and uppercase hex', () => {
    expect(() => filesystemPath(root, '..', 640)).toThrow('Invalid image key');
    expect(() => filesystemPath(root, `../${'a'.repeat(61)}`, 640)).toThrow();
    expect(() => filesystemPath(root, `..%2F${'a'.repeat(59)}`, 640)).toThrow();
    expect(() => filesystemPath(root, 'A'.repeat(64), 640)).toThrow();
    expect(() => filesystemPath(root, KEY, 641 as ImageWidth)).toThrow(
      'Invalid image width',
    );
  });
});

describe('filesystemImageStore', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'catalog-images-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('writes, reads, lists and removes a photo', async () => {
    const store = filesystemImageStore(root);
    expect(await store.list()).toEqual([]);
    await store.put(KEY, files(), new Date());
    expect(await store.get(KEY, 640)).toEqual(new Uint8Array([640 % 256]));
    expect(await store.get(OTHER, 640)).toBeNull();

    const old = new Date('2026-01-01T00:00:00.000Z');
    await utimes(filesystemPath(root, KEY, 1600), old, old);
    expect(await store.list()).toEqual([
      { key: KEY, uploadedAt: old.toISOString() },
    ]);

    await store.remove(KEY);
    expect(await store.get(KEY, 640)).toBeNull();
    expect(await store.list()).toEqual([]);
  });

  it('lists a key without its largest file as of unknown age', async () => {
    const store = filesystemImageStore(root);
    await store.put(
      KEY,
      new Map([[320 as const, new Uint8Array([1])]]),
      new Date(),
    );
    expect(await store.list()).toEqual([{ key: KEY, uploadedAt: null }]);
  });

  it('lists nothing when the directory does not exist', async () => {
    const store = filesystemImageStore(path.join(root, 'missing'));
    expect(await store.list()).toEqual([]);
  });

  it('refuses an invalid key before touching the disk', async () => {
    const store = filesystemImageStore(root);
    await expect(store.get('../etc', 320)).rejects.toThrow('Invalid image key');
    await expect(store.remove('..')).rejects.toThrow('Invalid image key');
  });
});

describe('netlifyImageStore', () => {
  it('writes each derivative with its upload time', async () => {
    const { data, client } = fakeBlobs();
    const store = netlifyImageStore(client);
    const when = new Date('2026-12-01T10:00:00.000Z');
    await store.put(KEY, files(), when);
    await store.put(OTHER, files(), when);
    data.set('stray/name.txt', { bytes: new Uint8Array(), metadata: {} });
    data.set(`${OTHER}/1600.webp`, {
      bytes: new Uint8Array(),
      metadata: {},
    });

    expect(data.get(`${KEY}/1600.webp`)?.metadata).toEqual({
      uploadedAt: when.toISOString(),
    });
    expect(await store.get(KEY, 1600)).toEqual(new Uint8Array([1600 % 256]));
    expect(await store.list()).toEqual([
      { key: KEY, uploadedAt: when.toISOString() },
      { key: OTHER, uploadedAt: null },
    ]);

    await store.remove(KEY);
    expect(await store.get(KEY, 320)).toBeNull();
    await expect(store.get('nope', 320)).rejects.toThrow();
  });
});

describe('createImageStore', () => {
  it('uses the local directory off Netlify', async () => {
    const opened: unknown[] = [];
    const root = await mkdtemp(path.join(tmpdir(), 'catalog-images-'));
    try {
      const store = createImageStore(
        {},
        (options) => {
          opened.push(options);
          return fakeBlobs().client;
        },
        root,
      );
      await store.put(KEY, files(), new Date());
      expect(await store.get(KEY, 320)).not.toBeNull();
      expect(opened).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('opens the store that matches the context on Netlify', () => {
    const opened: unknown[] = [];
    const open = (options: unknown) => {
      opened.push(options);
      return fakeBlobs().client;
    };
    createImageStore(
      {
        NETLIFY: 'true',
        CONTEXT: 'production',
        CATALOG_IMAGE_STORE: 'catalog-images-prod',
      },
      open,
    );
    createImageStore(
      {
        CATALOG_IMAGE_RUNTIME: 'netlify',
        CATALOG_IMAGE_CONTEXT: 'deploy-preview',
        CATALOG_IMAGE_STORE: 'catalog-images-stg',
      },
      open,
    );
    expect(opened).toEqual([
      {
        name: 'catalog-images-prod',
        consistency: 'strong',
        region: 'us-east-2',
      },
      {
        name: 'catalog-images-stg',
        consistency: 'strong',
        region: 'us-east-2',
      },
    ]);
  });

  it('uses Netlify Blobs in a CLI-built function without NETLIFY', () => {
    const opened: unknown[] = [];
    createImageStore(
      {
        NETLIFY_BLOBS_CONTEXT: 'eyJzaXRlSUQiOiJ4In0=',
        CATALOG_IMAGE_RUNTIME: 'local',
        CATALOG_IMAGE_CONTEXT: 'deploy-preview',
        CATALOG_IMAGE_STORE: 'catalog-images-stg',
      },
      (options) => {
        opened.push(options);
        return fakeBlobs().client;
      },
    );
    expect(opened).toEqual([
      {
        name: 'catalog-images-stg',
        consistency: 'strong',
        region: 'us-east-2',
      },
    ]);
  });

  it('refuses a missing or crossed store name', () => {
    const open = () => fakeBlobs().client;
    expect(() =>
      createImageStore({ NETLIFY: 'true', CONTEXT: 'production' }, open),
    ).toThrow(ImageStoreConfigError);
    expect(() =>
      createImageStore(
        {
          NETLIFY: 'true',
          CONTEXT: 'branch-deploy',
          CATALOG_IMAGE_STORE: 'catalog-images-prod',
        },
        open,
      ),
    ).toThrow('must use catalog-images-stg');
  });
});
