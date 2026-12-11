import * as Sentry from '@sentry/nextjs';
import { revalidatePath } from 'next/cache';

import {
  AccessChangedError,
  routeTransaction,
  withRoute,
} from '@/lib/auth/io/guard';
import { saveUploadedImage, uploadTarget } from '@/lib/catalog/io/images';
import {
  imageStore,
  ImageStoreConfigError,
} from '@/lib/catalog/io/image-store';
import { processImage } from '@/lib/catalog/io/process-image';
import {
  SIZE_MESSAGE,
  UPLOAD_BODY_MAX_BYTES,
  UPLOAD_MAX_BYTES,
} from '@/lib/catalog/logic/images';
import { isUuid } from '@/lib/users/logic/rules';

export const runtime = 'nodejs';
// Decoding and four WebP encodes of a 2400px photo; see the staging probe.
export const maxDuration = 26;

const EDIT = { allow: ['active'], permission: 'catalog.edit' } as const;

function refuse(
  status: number,
  key: string,
  message: string,
  extra: { stale?: boolean } = {},
): Response {
  return Response.json(
    { ok: false, errors: { [key]: message }, ...extra },
    { status },
  );
}

/** The body up to `max` bytes; null as soon as it is longer. */
async function readLimited(
  request: Request,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

/**
 * Adds a photo to a product, or replaces the file of one (`?imagem=<id>`).
 * Multipart fields: `file`, `version`, `altText`, `variantId`.
 */
export const POST = withRoute(EDIT, async (ctx, request) => {
  const url = new URL(request.url);
  const productId = url.pathname.split('/').at(-2) ?? '';
  const imageId = url.searchParams.get('imagem') || null;
  if (!isUuid(productId) || (imageId !== null && !isUuid(imageId))) {
    return refuse(404, 'form', 'Produto não encontrado. Recarregue a página.');
  }
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > UPLOAD_BODY_MAX_BYTES) {
    return refuse(413, 'file', SIZE_MESSAGE);
  }

  const target = await uploadTarget(ctx, productId, imageId);
  if (!target.ok) {
    return refuse(
      target.status,
      target.status === 409 ? 'file' : 'form',
      target.message,
    );
  }

  const body = await readLimited(request, UPLOAD_BODY_MAX_BYTES);
  if (!body) return refuse(413, 'file', SIZE_MESSAGE);
  let form: FormData;
  try {
    form = await new Response(new Blob([body]), {
      headers: { 'content-type': request.headers.get('content-type') ?? '' },
    }).formData();
  } catch {
    return refuse(400, 'file', 'Envie a foto pelo formulário.');
  }
  const file = form.get('file');
  const version = Number(field(form, 'version'));
  if (!(file instanceof Blob) || !Number.isInteger(version) || version < 1) {
    return refuse(400, 'file', 'Escolha uma foto.');
  }
  if (file.size > UPLOAD_MAX_BYTES) return refuse(413, 'file', SIZE_MESSAGE);

  const processed = await processImage(
    new Uint8Array(await file.arrayBuffer()),
  );
  if (!processed.ok) return refuse(415, 'file', processed.message);
  const image = processed.image;
  const now = new Date();

  try {
    await imageStore().put(image.key, image.files, now);
  } catch (error) {
    Sentry.captureException(error);
    const message =
      error instanceof ImageStoreConfigError
        ? 'O armazenamento de imagens não está configurado. Avise o suporte.'
        : 'Não foi possível guardar a foto. Tente novamente.';
    return refuse(503, 'form', message);
  }

  let result;
  try {
    result = await routeTransaction(ctx, EDIT, (current, trx) =>
      saveUploadedImage(current, trx, {
        productId,
        version,
        imageId,
        altText: field(form, 'altText'),
        variantId: field(form, 'variantId'),
        blobKey: image.key,
        width: image.width,
        height: image.height,
        now,
      }),
    );
  } catch (error) {
    if (error instanceof AccessChangedError) {
      return Response.json({ message: 'Forbidden' }, { status: 403 });
    }
    throw error;
  }
  if (!result.ok) {
    return Response.json(result, { status: result.stale ? 409 : 422 });
  }
  revalidatePath('/admin/catalogo');
  revalidatePath(`/admin/catalogo/${productId}`);
  return Response.json(result);
});
