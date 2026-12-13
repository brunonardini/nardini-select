import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { statusChange, type StatusAction } from '@/lib/catalog/logic/status';

import { checkPublication } from './checklist';
import { activeKitsUsing } from './kits';
import {
  bumpVersion,
  lockProduct,
  productInUse,
  refusal,
  type CatalogResult,
  type VariantsInUse,
} from './shared';

/**
 * Activates, archives, restores or deletes a product under the product
 * lock. Going live re-runs the checklist inside the transaction.
 */
export async function changeProductStatus(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string; version: number; action: StatusAction; now: Date },
  inUse: VariantsInUse,
): Promise<CatalogResult<{ version: number; status: string | null }>> {
  const locked = await lockProduct(trx, input.id, input.version);
  if (!locked.ok) return locked.result;
  const product = locked.product;
  const pending = await checkPublication(trx, input.id);
  const change = statusChange({
    action: input.action,
    status: product.status,
    activatedAt: product.activated_at,
    pending,
    activeKits: await activeKitsUsing(trx, { productId: input.id }),
  });
  if (!change.ok) {
    return { ...refusal('form', change.message), pending };
  }

  if (change.to === null) {
    if (await productInUse(trx, input.id, inUse)) {
      return refusal(
        'form',
        'Este produto tem movimentos de estoque ou compras e não pode ser excluído.',
      );
    }
    // Owned rows cascade; image blobs stay for `npm run catalog:sweep`.
    await trx.deleteFrom('products').where('id', '=', input.id).execute();
    await ctx.audit('catalog.product_deleted', input.id, {});
    return { ok: true, version: product.version, status: null };
  }

  const now = input.now.toISOString();
  await trx
    .updateTable('products')
    .set(
      change.to === 'active'
        ? { status: 'active', activated_at: now, archived_at: null }
        : { status: 'archived', archived_at: now },
    )
    .where('id', '=', input.id)
    .execute();
  const version = await bumpVersion(trx, input.id, input.now);
  await ctx.audit('catalog.product_status_changed', input.id, {
    from: product.status,
    to: change.to,
  });
  return { ok: true, version, status: change.to };
}
