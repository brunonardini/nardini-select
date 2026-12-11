import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import {
  checkAltText,
  IMAGE_LIMIT,
  LIMIT_MESSAGE,
  moveImage,
  type ImageMove,
} from '@/lib/catalog/logic/images';
import { getDatabase } from '@/lib/db/io/client';
import { isUuid } from '@/lib/users/logic/rules';

import {
  bumpVersion,
  lockProduct,
  MISSING_PRODUCT,
  refusal,
  type CatalogResult,
} from './shared';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

export type ImageRow = {
  id: string;
  blobKey: string;
  width: number;
  height: number;
  altText: string;
  variantId: string | null;
};

const MISSING_IMAGE = 'Imagem não encontrada. Recarregue a página.';
const VARIANT_MESSAGE = 'Escolha uma variante deste produto.';

/** The product's photos, the main one first. */
export async function loadImages(
  db: Reader,
  productId: string,
): Promise<ImageRow[]> {
  const rows = await db
    .selectFrom('product_images')
    .select(['id', 'blob_key', 'width', 'height', 'alt_text', 'variant_id'])
    .where('product_id', '=', productId)
    .orderBy('position')
    .orderBy('created_at')
    .execute();
  return rows.map((row) => ({
    id: row.id,
    blobKey: row.blob_key,
    width: row.width,
    height: row.height,
    altText: row.alt_text,
    variantId: row.variant_id,
  }));
}

/**
 * The cheap check the upload route runs before it decodes anything. The
 * locked transaction checks again.
 */
export async function uploadTarget(
  ctx: AuthorizedContext,
  productId: string,
  imageId: string | null,
): Promise<{ ok: true } | { ok: false; status: 404 | 409; message: string }> {
  void ctx;
  const db = await getDatabase();
  const product = await db
    .selectFrom('products')
    .select('id')
    .where('id', '=', productId)
    .executeTakeFirst();
  if (!product) return { ok: false, status: 404, message: MISSING_PRODUCT };
  const images = await loadImages(db, productId);
  if (imageId) {
    return images.some((image) => image.id === imageId)
      ? { ok: true }
      : { ok: false, status: 404, message: MISSING_IMAGE };
  }
  return images.length < IMAGE_LIMIT
    ? { ok: true }
    : { ok: false, status: 409, message: LIMIT_MESSAGE };
}

/** The image route serves a key only while a row points to it. */
export async function isReferencedKey(
  ctx: AuthorizedContext,
  key: string,
): Promise<boolean> {
  void ctx;
  const db = await getDatabase();
  const row = await db
    .selectFrom('product_images')
    .select('id')
    .where('blob_key', '=', key)
    .limit(1)
    .executeTakeFirst();
  return Boolean(row);
}

/** The main photo of each product, for the listing cards. */
export async function mainImages(
  db: Reader,
  productIds: readonly string[],
): Promise<Map<string, { blobKey: string; altText: string }>> {
  if (productIds.length === 0) return new Map();
  const rows = await db
    .selectFrom('product_images')
    .select(['product_id', 'blob_key', 'alt_text'])
    .distinctOn('product_id')
    .where('product_id', 'in', [...productIds])
    .orderBy('product_id')
    .orderBy('position')
    .orderBy('created_at')
    .execute();
  return new Map(
    rows.map((row) => [
      row.product_id,
      { blobKey: row.blob_key, altText: row.alt_text },
    ]),
  );
}

type Details = { altText: string; variantId: string };

/** Alt text and variant, checked against the locked product. */
async function checkDetails(
  trx: Transaction<DB>,
  productId: string,
  input: Details,
): Promise<
  | { ok: true; altText: string; variantId: string | null }
  | { ok: false; errors: Record<string, string> }
> {
  const errors: Record<string, string> = {};
  const alt = checkAltText(input.altText);
  if (!alt.ok) errors.altText = alt.message;
  let variantId: string | null = null;
  if (input.variantId) {
    const variant = isUuid(input.variantId)
      ? await trx
          .selectFrom('product_variants')
          .select('id')
          .where('id', '=', input.variantId)
          .where('product_id', '=', productId)
          .executeTakeFirst()
      : undefined;
    if (variant) variantId = variant.id;
    else errors.variantId = VARIANT_MESSAGE;
  }
  if (!alt.ok || errors.variantId) return { ok: false, errors };
  return { ok: true, altText: alt.value, variantId };
}

async function renumber(
  trx: Transaction<DB>,
  productId: string,
  ids: readonly string[],
): Promise<void> {
  for (const [index, id] of ids.entries()) {
    await trx
      .updateTable('product_images')
      .set({ position: index + 1 })
      .where('id', '=', id)
      .where('product_id', '=', productId)
      .execute();
  }
}

/**
 * Adds a processed photo, or replaces the file of an existing one. The
 * blobs are already stored; a refusal here leaves them for the sweep.
 */
export async function saveUploadedImage(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: Details & {
    productId: string;
    version: number;
    imageId: string | null;
    blobKey: string;
    width: number;
    height: number;
    now: Date;
  },
): Promise<CatalogResult<{ version: number; imageId: string }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const images = await loadImages(trx, input.productId);
  const existing = input.imageId
    ? images.find((image) => image.id === input.imageId)
    : undefined;
  if (input.imageId && !existing) return refusal('form', MISSING_IMAGE);
  if (!existing && images.length >= IMAGE_LIMIT) {
    return refusal('file', LIMIT_MESSAGE);
  }
  const details = await checkDetails(trx, input.productId, input);
  if (!details.ok) return { ok: false, errors: details.errors };

  const now = input.now.toISOString();
  let imageId: string;
  if (existing) {
    imageId = existing.id;
    await trx
      .updateTable('product_images')
      .set({
        blob_key: input.blobKey,
        width: input.width,
        height: input.height,
        alt_text: details.altText,
        variant_id: details.variantId,
        updated_at: now,
      })
      .where('id', '=', existing.id)
      .execute();
  } else {
    const row = await trx
      .insertInto('product_images')
      .values({
        product_id: input.productId,
        variant_id: details.variantId,
        blob_key: input.blobKey,
        width: input.width,
        height: input.height,
        alt_text: details.altText,
        position: images.length + 1,
        created_at: now,
        updated_at: now,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    imageId = row.id;
  }

  const version = await bumpVersion(trx, input.productId, input.now);
  if (existing) {
    await ctx.audit('catalog.image_updated', input.productId, {
      image_id: imageId,
      fields: [
        'file',
        ...(existing.altText !== details.altText ? ['alt_text'] : []),
        ...(existing.variantId !== details.variantId ? ['variant'] : []),
      ],
    });
  } else {
    await ctx.audit('catalog.image_added', input.productId, {
      image_id: imageId,
    });
  }
  return { ok: true, version, imageId };
}

/** Alt text and variant of one photo, without a new file. */
export async function updateImage(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: Details & {
    productId: string;
    version: number;
    imageId: string;
    now: Date;
  },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const images = await loadImages(trx, input.productId);
  const existing = images.find((image) => image.id === input.imageId);
  if (!existing) return refusal('form', MISSING_IMAGE);
  const details = await checkDetails(trx, input.productId, input);
  if (!details.ok) return { ok: false, errors: details.errors };

  const fields = [
    ...(existing.altText !== details.altText ? ['alt_text' as const] : []),
    ...(existing.variantId !== details.variantId ? ['variant' as const] : []),
  ];
  if (fields.length === 0) return { ok: true, version: input.version };
  await trx
    .updateTable('product_images')
    .set({
      alt_text: details.altText,
      variant_id: details.variantId,
      updated_at: input.now.toISOString(),
    })
    .where('id', '=', existing.id)
    .execute();
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.image_updated', input.productId, {
    image_id: existing.id,
    fields,
  });
  return { ok: true, version };
}

/** Moves one photo up, down, or to the front (the main photo). */
export async function moveImageRow(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: {
    productId: string;
    version: number;
    imageId: string;
    move: ImageMove;
    now: Date;
  },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const images = await loadImages(trx, input.productId);
  if (!images.some((image) => image.id === input.imageId)) {
    return refusal('form', MISSING_IMAGE);
  }
  const order = moveImage(
    images.map((image) => image.id),
    input.imageId,
    input.move,
  );
  if (!order) return { ok: true, version: input.version };
  await renumber(trx, input.productId, order);
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.image_updated', input.productId, {
    image_id: input.imageId,
    fields: ['position'],
  });
  return { ok: true, version };
}

/** Deletes the row only. `npm run catalog:sweep` removes unused blobs. */
export async function removeImage(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { productId: string; version: number; imageId: string; now: Date },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const deleted = await trx
    .deleteFrom('product_images')
    .where('id', '=', input.imageId)
    .where('product_id', '=', input.productId)
    .executeTakeFirst();
  if (Number(deleted.numDeletedRows) === 0) {
    return refusal('form', MISSING_IMAGE);
  }
  const rest = await loadImages(trx, input.productId);
  await renumber(
    trx,
    input.productId,
    rest.map((image) => image.id),
  );
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.image_removed', input.productId, {
    image_id: input.imageId,
  });
  return { ok: true, version };
}

/** Copies photo rows to a duplicated product; the blobs are shared. */
export async function copyImages(
  trx: Transaction<DB>,
  input: {
    sourceId: string;
    copyId: string;
    variantIds: ReadonlyMap<string, string>;
    now: Date;
  },
): Promise<void> {
  const rows = await trx
    .selectFrom('product_images')
    .selectAll()
    .where('product_id', '=', input.sourceId)
    .orderBy('position')
    .execute();
  if (rows.length === 0) return;
  const now = input.now.toISOString();
  await trx
    .insertInto('product_images')
    .values(
      rows.map((row) => ({
        product_id: input.copyId,
        variant_id: row.variant_id
          ? (input.variantIds.get(row.variant_id) ?? null)
          : null,
        blob_key: row.blob_key,
        width: row.width,
        height: row.height,
        alt_text: row.alt_text,
        position: row.position,
        created_at: now,
        updated_at: now,
      })),
    )
    .execute();
}
