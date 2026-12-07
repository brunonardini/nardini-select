'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  deleteCategory,
  moveCategory,
  saveCategory,
} from '@/lib/catalog/io/categories';
import type { CatalogResult } from '@/lib/catalog/io/shared';

const PAGE = '/admin/catalogo/categorias';
const EDIT = { allow: ['active'], permission: 'catalog.edit' } as const;

export async function saveCategoryAction(input: {
  id: string | null;
  name: string;
  parentId: string | null;
  isActive: boolean;
}): Promise<CatalogResult<{ id: string }>> {
  const result = await withAction(
    'saveCategory',
    EDIT,
    z.object({
      id: z.uuid().nullable(),
      name: z.string().max(200),
      parentId: z.uuid().nullable(),
      isActive: z.boolean(),
    }),
    async (ctx, values, trx) =>
      saveCategory(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) revalidatePath(PAGE);
  return result;
}

export async function moveCategoryAction(input: {
  id: string;
  position: number;
}): Promise<CatalogResult<{ position: number; total: number }>> {
  const result = await withAction(
    'moveCategory',
    EDIT,
    z.object({ id: z.uuid(), position: z.int().min(0).max(999) }),
    async (ctx, values, trx) =>
      moveCategory(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) revalidatePath(PAGE);
  return result;
}

export async function deleteCategoryAction(id: string): Promise<CatalogResult> {
  const result = await withAction(
    'deleteCategory',
    EDIT,
    z.object({ id: z.uuid() }),
    async (ctx, values, trx) => deleteCategory(ctx, trx, values),
  )({ id });
  if (result.ok) revalidatePath(PAGE);
  return result;
}
