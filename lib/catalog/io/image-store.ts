// No `server-only` import and only relative imports: `npm run
// catalog:sweep` loads this file with plain Node.
import {
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';

import { getStore, type GetStoreOptions, type Store } from '@netlify/blobs';

import {
  blobName,
  checkStoreName,
  IMAGE_WIDTHS,
  imageBackend,
  isBlobKey,
  LARGEST_WIDTH,
  parseBlobName,
  type ImageWidth,
} from '../logic/images.ts';

type Bytes = Uint8Array<ArrayBuffer>;

/** One stored photo: its key and when it was written, if known. */
type StoredImage = { key: string; uploadedAt: string | null };

export type ImageStore = {
  /** Writes every derivative of one photo. Rewriting a key is harmless. */
  put(
    key: string,
    files: ReadonlyMap<ImageWidth, Bytes>,
    uploadedAt: Date,
  ): Promise<void>;
  get(key: string, width: ImageWidth): Promise<Bytes | null>;
  list(): Promise<StoredImage[]>;
  remove(key: string): Promise<void>;
};

/** The store is misconfigured: requests must fail, and Sentry must know. */
export class ImageStoreConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageStoreConfigError';
  }
}

/** Netlify runs the functions here; the store keeps the photos beside them. */
const REGION = 'us-east-2';

export const LOCAL_IMAGE_DIR = '.data/catalog-images';

type BlobsClient = Pick<
  Store,
  'set' | 'get' | 'list' | 'getMetadata' | 'delete'
>;

function checkKey(key: string): void {
  if (!isBlobKey(key)) throw new Error('Invalid image key.');
}

export function netlifyImageStore(store: BlobsClient): ImageStore {
  return {
    async put(key, files, uploadedAt) {
      checkKey(key);
      for (const [width, bytes] of files) {
        await store.set(blobName(key, width), new Blob([bytes]), {
          metadata: { uploadedAt: uploadedAt.toISOString() },
        });
      }
    },
    async get(key, width) {
      checkKey(key);
      const data = await store.get(blobName(key, width), {
        type: 'arrayBuffer',
      });
      return data ? new Uint8Array(data) : null;
    },
    async list() {
      const keys = new Set<string>();
      for await (const page of store.list({ paginate: true })) {
        for (const blob of page.blobs) {
          const parsed = parseBlobName(blob.key);
          if (parsed) keys.add(parsed.key);
        }
      }
      const result: StoredImage[] = [];
      for (const key of [...keys].sort()) {
        const entry = await store.getMetadata(blobName(key, LARGEST_WIDTH));
        const uploadedAt = entry?.metadata.uploadedAt;
        result.push({
          key,
          uploadedAt: typeof uploadedAt === 'string' ? uploadedAt : null,
        });
      }
      return result;
    },
    async remove(key) {
      checkKey(key);
      for (const width of IMAGE_WIDTHS)
        await store.delete(blobName(key, width));
    },
  };
}

/**
 * The file of one derivative under `root`. The path is built only from a
 * checked key and width, and must stay inside the root.
 */
export function filesystemPath(
  root: string,
  key: string,
  width: ImageWidth,
): string {
  checkKey(key);
  if (!(IMAGE_WIDTHS as readonly number[]).includes(width)) {
    throw new Error('Invalid image width.');
  }
  const base = path.resolve(root);
  const file = path.resolve(base, key, `${width}.webp`);
  const relative = path.relative(base, file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Image path escapes the store.');
  }
  return file;
}

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}

/** Development and E2E: a gitignored directory in the project. */
export function filesystemImageStore(root: string): ImageStore {
  const base = path.resolve(root);
  return {
    async put(key, files, uploadedAt) {
      for (const [width, bytes] of files) {
        const file = filesystemPath(base, key, width);
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, bytes);
      }
      void uploadedAt;
    },
    async get(key, width) {
      try {
        return new Uint8Array(await readFile(filesystemPath(base, key, width)));
      } catch (error) {
        if (missing(error)) return null;
        throw error;
      }
    },
    async list() {
      let names: string[];
      try {
        names = await readdir(base);
      } catch (error) {
        if (missing(error)) return [];
        throw error;
      }
      const result: StoredImage[] = [];
      for (const key of names.filter(isBlobKey).sort()) {
        try {
          const info = await stat(filesystemPath(base, key, LARGEST_WIDTH));
          result.push({ key, uploadedAt: info.mtime.toISOString() });
        } catch (error) {
          if (!missing(error)) throw error;
          result.push({ key, uploadedAt: null });
        }
      }
      return result;
    },
    async remove(key) {
      checkKey(key);
      await rm(path.dirname(filesystemPath(base, key, LARGEST_WIDTH)), {
        recursive: true,
        force: true,
      });
    },
  };
}

export type ImageStoreEnv = {
  NETLIFY?: string;
  /** Set by Netlify in each function; `@netlify/blobs` reads it too. */
  NETLIFY_BLOBS_CONTEXT?: string;
  CONTEXT?: string;
  CATALOG_IMAGE_STORE?: string;
  /** Inlined by next.config.ts from the build, see there. */
  CATALOG_IMAGE_RUNTIME?: string;
  CATALOG_IMAGE_CONTEXT?: string;
};

/**
 * Netlify Blobs when running on Netlify, with the store name checked
 * against the deploy context; the local directory everywhere else.
 */
export function createImageStore(
  env: ImageStoreEnv,
  open: (options: GetStoreOptions) => BlobsClient = getStore,
  root = LOCAL_IMAGE_DIR,
): ImageStore {
  const backend = imageBackend({
    netlify: env.NETLIFY,
    blobsContext: Boolean(env.NETLIFY_BLOBS_CONTEXT),
    runtime: env.CATALOG_IMAGE_RUNTIME,
  });
  if (backend === 'filesystem') return filesystemImageStore(root);
  const checked = checkStoreName({
    context: env.CONTEXT || env.CATALOG_IMAGE_CONTEXT || undefined,
    name: env.CATALOG_IMAGE_STORE,
  });
  if (!checked.ok) throw new ImageStoreConfigError(checked.message);
  return netlifyImageStore(
    open({ name: checked.name, consistency: 'strong', region: REGION }),
  );
}

/** A named Netlify store from outside Netlify, for the sweep. */
export function remoteImageStore(input: {
  name: string;
  siteID: string;
  token: string;
}): ImageStore {
  return netlifyImageStore(
    getStore({ ...input, consistency: 'strong', region: REGION }),
  );
}

let current: ImageStore | null = null;

/** The app's store, chosen on first use so `next build` never needs it. */
export function imageStore(): ImageStore {
  current ??= createImageStore({
    NETLIFY: process.env.NETLIFY,
    NETLIFY_BLOBS_CONTEXT:
      process.env.NETLIFY_BLOBS_CONTEXT ||
      ((globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext ??
        undefined),
    CONTEXT: process.env.CONTEXT,
    CATALOG_IMAGE_STORE: process.env.CATALOG_IMAGE_STORE,
    CATALOG_IMAGE_RUNTIME: process.env.CATALOG_IMAGE_RUNTIME,
    CATALOG_IMAGE_CONTEXT: process.env.CATALOG_IMAGE_CONTEXT,
  });
  return current;
}
