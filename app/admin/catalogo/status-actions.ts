'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import type { CatalogResult } from '@/lib/catalog/io/shared';
import { changeProductStatus } from '@/lib/catalog/io/status';
import type { StatusAction } from '@/lib/catalog/logic/status';
import { hasMovements } from '@/lib/inventory/io/movements';

const LISTING = '/admin/catalogo';
const PUBLISH = { allow: ['active'], permission: 'catalog.publish' } as const;

type StatusInput = { id: string; version: number };
type StatusResult = CatalogResult<{ version: number; status: string | null }>;

const schema = z.object({
  id: z.uuid(),
  version: z.number().int().min(1),
});

/** Status changes need `catalog.publish`; edits never write the status. */
function statusAction(name: string, action: StatusAction) {
  return async (input: StatusInput): Promise<StatusResult> => {
    const parsed = schema.parse(input);
    const result = await withAction(
      name,
      PUBLISH,
      schema,
      async (ctx, values, trx) =>
        changeProductStatus(
          ctx,
          trx,
          { ...values, action, now: new Date() },
          hasMovements,
        ),
    )(parsed);
    if (result.ok) {
      revalidatePath(LISTING);
      if (result.status) revalidatePath(`${LISTING}/${parsed.id}`);
    }
    return result;
  };
}

const activate = statusAction('activateProduct', 'activate');
const archive = statusAction('archiveProduct', 'archive');
const restore = statusAction('restoreProduct', 'restore');
const remove = statusAction('deleteDraftProduct', 'delete');

export async function activateProductAction(input: StatusInput) {
  return activate(input);
}

export async function archiveProductAction(input: StatusInput) {
  return archive(input);
}

export async function restoreProductAction(input: StatusInput) {
  return restore(input);
}

export async function deleteDraftAction(input: StatusInput) {
  return remove(input);
}
