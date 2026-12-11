import * as Sentry from '@sentry/nextjs';

import { withRoute } from '@/lib/auth/io/guard';
import { isReferencedKey } from '@/lib/catalog/io/images';
import {
  imageStore,
  ImageStoreConfigError,
} from '@/lib/catalog/io/image-store';
import { isBlobKey, parseImageWidth } from '@/lib/catalog/logic/images';

export const runtime = 'nodejs';

function missing(): Response {
  return new Response(null, { status: 404 });
}

/**
 * One derivative of a product photo, for the backoffice only. The key and
 * width are checked before any lookup, and only keys a product row still
 * references are served.
 */
export const GET = withRoute(
  { allow: ['active'], permission: 'catalog.view' },
  async (ctx, request) => {
    const parts = new URL(request.url).pathname.split('/');
    const key = parts.at(-2) ?? '';
    const width = parseImageWidth(parts.at(-1) ?? '');
    if (!isBlobKey(key) || !width) return missing();
    if (!(await isReferencedKey(ctx, key))) return missing();

    let bytes: Uint8Array<ArrayBuffer> | null;
    try {
      bytes = await imageStore().get(key, width);
    } catch (error) {
      if (!(error instanceof ImageStoreConfigError)) throw error;
      Sentry.captureException(error);
      return new Response(null, { status: 503 });
    }
    if (!bytes) return missing();
    return new Response(new Blob([bytes]), {
      headers: {
        'Content-Type': 'image/webp',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
        Vary: 'Cookie',
        'Cache-Control': 'private, max-age=86400',
      },
    });
  },
);
