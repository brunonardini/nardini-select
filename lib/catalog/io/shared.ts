import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import { STALE_MESSAGE } from '@/lib/catalog/logic/changes';
import { searchText } from '@/lib/catalog/logic/text';

type FieldErrors = Record<string, string>;

/** What every catalog action returns to its form. */
export type CatalogResult<T = object> =
  ({ ok: true } & T) | { ok: false; errors: FieldErrors; stale?: boolean };

export function refusal(key: string, message: string): CatalogResult<never> {
  return { ok: false, errors: { [key]: message } };
}

export const MISSING_PRODUCT = 'Produto não encontrado. Recarregue a página.';

/**
 * Locks the product row for the rest of the transaction and compares the
 * version the form loaded. Every product change goes through here.
 */
export async function lockProduct(
  trx: Transaction<DB>,
  id: string,
  version: number,
) {
  const product = await trx
    .selectFrom('products')
    .selectAll()
    .where('id', '=', id)
    .forUpdate()
    .executeTakeFirst();
  if (!product)
    return { ok: false as const, result: refusal('form', MISSING_PRODUCT) };
  if (product.version !== version) {
    return {
      ok: false as const,
      result: {
        ok: false as const,
        errors: { form: STALE_MESSAGE },
        stale: true,
      },
    };
  }
  return { ok: true as const, product };
}

/** Increments the version after a change and returns the new one. */
export async function bumpVersion(
  trx: Transaction<DB>,
  id: string,
  now: Date,
): Promise<number> {
  const row = await trx
    .updateTable('products')
    .set((eb) => ({
      version: eb('version', '+', 1),
      updated_at: now.toISOString(),
    }))
    .where('id', '=', id)
    .returning('version')
    .executeTakeFirstOrThrow();
  return row.version;
}

/** Recomputes the folded search text from name, brand and SKUs. */
export async function refreshSearchText(
  trx: Transaction<DB>,
  productIds: readonly string[],
): Promise<void> {
  for (const id of productIds) {
    const product = await trx
      .selectFrom('products')
      .innerJoin('brands', 'brands.id', 'products.brand_id')
      .select(['products.name', 'brands.name as brand'])
      .where('products.id', '=', id)
      .executeTakeFirstOrThrow();
    const skus = await trx
      .selectFrom('product_variants')
      .select('sku')
      .where('product_id', '=', id)
      .orderBy('position')
      .execute();
    await trx
      .updateTable('products')
      .set({
        search_text: searchText({
          name: product.name,
          brand: product.brand,
          skus: skus.map((row) => row.sku),
        }),
      })
      .where('id', '=', id)
      .execute();
  }
}

/** Option values no variant uses any more. */
export async function deleteUnusedOptionValues(
  trx: Transaction<DB>,
  productId: string,
): Promise<void> {
  await trx
    .deleteFrom('product_option_values')
    .where('product_id', '=', productId)
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('variant_option_values')
            .select('variant_option_values.option_value_id')
            .whereRef(
              'variant_option_values.option_value_id',
              '=',
              'product_option_values.id',
            ),
        ),
      ),
    )
    .execute();
}
