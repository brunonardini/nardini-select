'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  createProduct,
  duplicateProduct,
  saveProduct,
} from '@/lib/catalog/io/products';
import {
  moveImageRow,
  removeImage,
  updateImage,
} from '@/lib/catalog/io/images';
import { removeComponent, saveComponent } from '@/lib/catalog/io/kits';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { removeVariant, saveVariant } from '@/lib/catalog/io/variants';
import {
  kitComponentSchema,
  type KitComponentInput,
} from '@/lib/catalog/logic/kits';
import { productInputSchema } from '@/lib/catalog/logic/product-input';
import { variantInputSchema } from '@/lib/catalog/logic/variant-input';
import { hasMovements } from '@/lib/inventory/io/movements';

const LISTING = '/admin/catalogo';
const EDIT = { allow: ['active'], permission: 'catalog.edit' } as const;

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

function refresh(id?: string) {
  revalidatePath(LISTING);
  if (id) revalidatePath(`${LISTING}/${id}`);
}

/** Creates a draft from the short form; the page then opens it. */
export async function createProductAction(
  _previous: CatalogResult<{ id: string }> | null,
  formData: FormData,
): Promise<CatalogResult<{ id: string }>> {
  const result = await withAction(
    'createProduct',
    EDIT,
    z.object({
      name: z.string().max(400),
      productType: z.string().max(40),
      categoryId: z.string().max(64),
      brandId: z.string().max(64),
    }),
    async (ctx, input, trx) =>
      createProduct(ctx, trx, { ...input, now: new Date() }),
  )({
    name: text(formData.get('name')),
    productType: text(formData.get('productType')),
    categoryId: text(formData.get('categoryId')),
    brandId: text(formData.get('brandId')),
  });
  if (result.ok) refresh();
  return result;
}

export async function saveProductAction(
  input: unknown,
): Promise<CatalogResult<{ version: number }>> {
  const parsed = productInputSchema.parse(input);
  const result = await withAction(
    'saveProduct',
    EDIT,
    productInputSchema,
    async (ctx, values, trx) =>
      saveProduct(ctx, trx, { ...values, now: new Date() }, hasMovements),
  )(parsed);
  if (result.ok) refresh(parsed.id);
  return result;
}

export async function duplicateProductAction(
  id: string,
): Promise<CatalogResult<{ id: string }>> {
  const result = await withAction(
    'duplicateProduct',
    EDIT,
    z.object({ id: z.uuid() }),
    async (ctx, input, trx) =>
      duplicateProduct(ctx, trx, { id: input.id, now: new Date() }),
  )({ id });
  if (result.ok) refresh();
  return result;
}

export async function saveVariantAction(
  input: unknown,
): Promise<CatalogResult<{ version: number }>> {
  const parsed = variantInputSchema.parse(input);
  const result = await withAction(
    'saveVariant',
    EDIT,
    variantInputSchema,
    async (ctx, values, trx) =>
      saveVariant(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

export async function removeVariantAction(input: {
  productId: string;
  version: number;
  variantId: string;
}): Promise<CatalogResult<{ version: number }>> {
  const schema = z.object({
    productId: z.uuid(),
    version: z.number().int().min(1),
    variantId: z.uuid(),
  });
  const parsed = schema.parse(input);
  const result = await withAction(
    'removeVariant',
    EDIT,
    schema,
    async (ctx, values, trx) =>
      removeVariant(ctx, trx, { ...values, now: new Date() }, hasMovements),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

/** Adds a component to a kit, or changes its quantity. */
export async function saveComponentAction(
  input: KitComponentInput,
): Promise<CatalogResult<{ version: number }>> {
  const parsed = kitComponentSchema.parse(input);
  const result = await withAction(
    'saveComponent',
    EDIT,
    kitComponentSchema,
    async (ctx, values, trx) =>
      saveComponent(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

export async function removeComponentAction(input: {
  productId: string;
  version: number;
  variantId: string;
}): Promise<CatalogResult<{ version: number }>> {
  const schema = z.object({
    productId: z.uuid(),
    version: z.number().int().min(1),
    variantId: z.uuid(),
  });
  const parsed = schema.parse(input);
  const result = await withAction(
    'removeComponent',
    EDIT,
    schema,
    async (ctx, values, trx) =>
      removeComponent(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

const imageTarget = {
  productId: z.uuid(),
  version: z.number().int().min(1),
  imageId: z.uuid(),
};

/** Alt text and variant of a photo; a new file goes through the route. */
export async function updateImageAction(input: {
  productId: string;
  version: number;
  imageId: string;
  altText: string;
  variantId: string;
}): Promise<CatalogResult<{ version: number }>> {
  const schema = z.object({
    ...imageTarget,
    altText: z.string().max(1000),
    variantId: z.string().max(64),
  });
  const parsed = schema.parse(input);
  const result = await withAction(
    'updateImage',
    EDIT,
    schema,
    async (ctx, values, trx) =>
      updateImage(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

export async function moveImageAction(input: {
  productId: string;
  version: number;
  imageId: string;
  position: number;
}): Promise<CatalogResult<{ version: number }>> {
  const schema = z.object({
    ...imageTarget,
    position: z.number().int().min(0).max(100),
  });
  const parsed = schema.parse(input);
  const result = await withAction(
    'moveImage',
    EDIT,
    schema,
    async (ctx, values, trx) =>
      moveImageRow(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}

export async function removeImageAction(input: {
  productId: string;
  version: number;
  imageId: string;
}): Promise<CatalogResult<{ version: number }>> {
  const schema = z.object(imageTarget);
  const parsed = schema.parse(input);
  const result = await withAction(
    'removeImage',
    EDIT,
    schema,
    async (ctx, values, trx) =>
      removeImage(ctx, trx, { ...values, now: new Date() }),
  )(parsed);
  if (result.ok) refresh(parsed.productId);
  return result;
}
