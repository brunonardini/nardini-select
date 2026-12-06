import 'server-only';

import { sql, type Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { BRAND_NAME_MAX, entityName } from '@/lib/catalog/logic/rules';
import { slugify, uniqueSlug } from '@/lib/catalog/logic/text';
import { getDatabase } from '@/lib/db/io/client';

import { refreshSearchText, refusal, type CatalogResult } from './shared';

export type BrandItem = { id: string; name: string; productCount: number };

const MISSING = 'Marca não encontrada. Recarregue a página.';

export async function listBrands(ctx: AuthorizedContext): Promise<BrandItem[]> {
  void ctx;
  const db = await getDatabase();
  const rows = await db
    .selectFrom('brands')
    .select(['id', 'name'])
    .select((eb) =>
      eb
        .selectFrom('products')
        .select(eb.fn.countAll<string>().as('total'))
        .whereRef('products.brand_id', '=', 'brands.id')
        .as('product_count'),
    )
    .orderBy(sql`lower(name)`)
    .execute();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    productCount: Number(row.product_count),
  }));
}

/**
 * Creates or renames a brand. A rename refreshes the search text of the
 * brand's products in the same transaction.
 */
export async function saveBrand(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string | null; name: string; now: Date },
): Promise<CatalogResult<{ id: string }>> {
  const name = entityName(input.name, BRAND_NAME_MAX);
  if (!name) {
    return refusal(
      'name',
      `Informe um nome de até ${BRAND_NAME_MAX} caracteres.`,
    );
  }
  if (input.id) {
    const current = await trx
      .selectFrom('brands')
      .select('id')
      .where('id', '=', input.id)
      .forUpdate()
      .executeTakeFirst();
    if (!current) return refusal('form', MISSING);
  }
  // Checked first: a unique violation would abort the whole transaction.
  const taken = await trx
    .selectFrom('brands')
    .select('id')
    .where(sql<string>`lower(name)`, '=', name.toLowerCase())
    .$if(Boolean(input.id), (query) =>
      query.where('id', '<>', input.id as string),
    )
    .executeTakeFirst();
  if (taken) return refusal('name', 'Já existe uma marca com esse nome.');

  const base = slugify(name, 'marca');
  const slugs = await trx
    .selectFrom('brands')
    .select('slug')
    .where('slug', 'like', `${base}%`)
    .$if(Boolean(input.id), (query) =>
      query.where('id', '<>', input.id as string),
    )
    .execute();
  const slug = uniqueSlug(base, new Set(slugs.map((row) => row.slug)));
  const now = input.now.toISOString();

  let id = input.id;
  if (id) {
    await trx
      .updateTable('brands')
      .set({ name, slug, updated_at: now })
      .where('id', '=', id)
      .execute();
    const products = await trx
      .selectFrom('products')
      .select('id')
      .where('brand_id', '=', id)
      .forUpdate()
      .execute();
    await refreshSearchText(
      trx,
      products.map((row) => row.id),
    );
  } else {
    const row = await trx
      .insertInto('brands')
      .values({ name, slug, created_at: now, updated_at: now })
      .returning('id')
      .executeTakeFirstOrThrow();
    id = row.id;
  }
  await ctx.audit('catalog.brand_saved', id, {});
  return { ok: true, id };
}

export async function deleteBrand(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string },
): Promise<CatalogResult> {
  const brand = await trx
    .selectFrom('brands')
    .select('id')
    .where('id', '=', input.id)
    .forUpdate()
    .executeTakeFirst();
  if (!brand) return refusal('form', MISSING);
  const used = await trx
    .selectFrom('products')
    .select('id')
    .where('brand_id', '=', input.id)
    .executeTakeFirst();
  if (used) return refusal('form', 'Esta marca tem produtos.');
  await trx.deleteFrom('brands').where('id', '=', input.id).execute();
  await ctx.audit('catalog.brand_deleted', input.id, {});
  return { ok: true };
}
