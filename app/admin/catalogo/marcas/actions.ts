'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import { deleteBrand, saveBrand } from '@/lib/catalog/io/brands';
import type { CatalogResult } from '@/lib/catalog/io/shared';

const PAGE = '/admin/catalogo/marcas';
const EDIT = { allow: ['active'], permission: 'catalog.edit' } as const;

export async function saveBrandAction(input: {
  id: string | null;
  name: string;
}): Promise<CatalogResult<{ id: string }>> {
  const result = await withAction(
    'saveBrand',
    EDIT,
    z.object({ id: z.uuid().nullable(), name: z.string().max(200) }),
    async (ctx, values, trx) =>
      saveBrand(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) {
    revalidatePath(PAGE);
    revalidatePath('/admin/catalogo');
  }
  return result;
}

export async function deleteBrandAction(id: string): Promise<CatalogResult> {
  const result = await withAction(
    'deleteBrand',
    EDIT,
    z.object({ id: z.uuid() }),
    async (ctx, values, trx) => deleteBrand(ctx, trx, values),
  )({ id });
  if (result.ok) revalidatePath(PAGE);
  return result;
}
