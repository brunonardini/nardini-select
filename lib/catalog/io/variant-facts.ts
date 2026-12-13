import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import { searchText } from '@/lib/catalog/logic/text';
import { getDatabase } from '@/lib/db/io/client';

import { variantTitles } from './kits';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

/** What other modules may know about a variant. */
export type VariantFacts = {
  id: string;
  /** Product name and option values. */
  title: string;
  sku: string | null;
  /** Folded title, brand and SKU. */
  searchText: string;
  productType: string;
  productStatus: string;
  isActive: boolean;
};

async function loadFacts(
  db: Reader,
  ids: readonly string[] | null,
): Promise<VariantFacts[]> {
  if (ids?.length === 0) return [];
  const rows = await db
    .selectFrom('product_variants')
    .innerJoin('products', 'products.id', 'product_variants.product_id')
    .innerJoin('brands', 'brands.id', 'products.brand_id')
    .select([
      'product_variants.id',
      'product_variants.sku',
      'product_variants.is_active',
      'products.name',
      'products.product_type',
      'products.status',
      'brands.name as brand',
    ])
    .$if(ids !== null, (q) =>
      q.where('product_variants.id', 'in', ids as string[]),
    )
    .orderBy('products.name')
    .orderBy('product_variants.position')
    .orderBy('product_variants.id')
    .execute();
  const titles = await variantTitles(db, rows);
  return rows.map((row) => {
    const title = titles.get(row.id) as string;
    return {
      id: row.id,
      title,
      sku: row.sku,
      searchText: searchText({
        name: title,
        brand: row.brand,
        skus: [row.sku],
      }),
      productType: row.product_type,
      productStatus: row.status,
      isActive: row.is_active,
    };
  });
}

/** The given variants, or every one, ordered by product name. */
export async function listVariants(
  ids: readonly string[] | null = null,
): Promise<VariantFacts[]> {
  return loadFacts(await getDatabase(), ids);
}

/**
 * Locks the products of the variants in share mode, in id order, and
 * returns the facts as they stand under the lock. A catalog change that
 * deletes or repurposes one of them waits for the transaction. Variants
 * that do not exist are left out.
 */
export async function lockVariants(
  trx: Transaction<DB>,
  ids: readonly string[],
): Promise<VariantFacts[]> {
  if (ids.length === 0) return [];
  await trx
    .selectFrom('products')
    .select('id')
    .where('id', 'in', (eb) =>
      eb
        .selectFrom('product_variants')
        .select('product_id')
        .where('id', 'in', ids),
    )
    .orderBy('id')
    .forShare()
    .execute();
  return loadFacts(trx, ids);
}
