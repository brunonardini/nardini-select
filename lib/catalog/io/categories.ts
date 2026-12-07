import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import {
  CATEGORY_NAME_MAX,
  entityName,
  moveToPosition,
  parentError,
} from '@/lib/catalog/logic/rules';
import { slugify, uniqueSlug } from '@/lib/catalog/logic/text';
import { getDatabase } from '@/lib/db/io/client';

import { refusal, type CatalogResult } from './shared';

export type CategoryItem = {
  id: string;
  name: string;
  parentId: string | null;
  isActive: boolean;
  productCount: number;
  childCount: number;
};

const MISSING = 'Categoria não encontrada. Recarregue a página.';

/** Top-level categories by position, each followed by its children. */
export async function listCategories(
  ctx: AuthorizedContext,
): Promise<CategoryItem[]> {
  void ctx;
  const db = await getDatabase();
  const rows = await db
    .selectFrom('categories')
    .select(['id', 'name', 'parent_id', 'is_active', 'position'])
    .select((eb) => [
      eb
        .selectFrom('products')
        .select(eb.fn.countAll<string>().as('total'))
        .whereRef('products.category_id', '=', 'categories.id')
        .as('product_count'),
      eb
        .selectFrom('categories as children')
        .select(eb.fn.countAll<string>().as('total'))
        .whereRef('children.parent_id', '=', 'categories.id')
        .as('child_count'),
    ])
    .orderBy('position')
    .orderBy('name')
    .execute();
  const items = rows.map((row) => ({
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    isActive: row.is_active,
    productCount: Number(row.product_count),
    childCount: Number(row.child_count),
  }));
  return items
    .filter((item) => item.parentId === null)
    .flatMap((root) => [
      root,
      ...items.filter((item) => item.parentId === root.id),
    ]);
}

async function lockGroup(trx: Transaction<DB>, parentId: string | null) {
  let query = trx
    .selectFrom('categories')
    .select('id')
    .orderBy('id')
    .forUpdate();
  query =
    parentId === null
      ? query.where('parent_id', 'is', null)
      : query.where('parent_id', '=', parentId);
  await query.execute();
}

async function siblings(trx: Transaction<DB>, parentId: string | null) {
  let query = trx
    .selectFrom('categories')
    .select(['id', 'position'])
    .orderBy('position')
    .orderBy('name');
  query =
    parentId === null
      ? query.where('parent_id', 'is', null)
      : query.where('parent_id', '=', parentId);
  return query.execute();
}

export async function saveCategory(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: {
    id: string | null;
    name: string;
    parentId: string | null;
    isActive: boolean;
    now: Date;
  },
): Promise<CatalogResult<{ id: string }>> {
  const name = entityName(input.name, CATEGORY_NAME_MAX);
  if (!name) {
    return refusal(
      'name',
      `Informe um nome de até ${CATEGORY_NAME_MAX} caracteres.`,
    );
  }
  const current = input.id
    ? await trx
        .selectFrom('categories')
        .select(['id', 'parent_id'])
        .where('id', '=', input.id)
        .forUpdate()
        .executeTakeFirst()
    : null;
  if (input.id && !current) return refusal('form', MISSING);

  const parent = input.parentId
    ? await trx
        .selectFrom('categories')
        .select('parent_id')
        .where('id', '=', input.parentId)
        .executeTakeFirst()
    : null;
  const children = input.id
    ? await trx
        .selectFrom('categories')
        .select('id')
        .where('parent_id', '=', input.id)
        .executeTakeFirst()
    : undefined;
  const problem = parentError({
    id: input.id,
    parentId: input.parentId,
    parentOfParent:
      parent === undefined ? undefined : (parent?.parent_id ?? null),
    hasChildren: Boolean(children),
  });
  if (problem) return refusal('parentId', problem);

  const base = slugify(name, 'categoria');
  const taken = await trx
    .selectFrom('categories')
    .select('slug')
    .where('slug', 'like', `${base}%`)
    .$if(Boolean(input.id), (query) =>
      query.where('id', '<>', input.id as string),
    )
    .execute();
  const slug = uniqueSlug(base, new Set(taken.map((row) => row.slug)));
  const now = input.now.toISOString();

  let id = input.id;
  if (id) {
    const moved = current?.parent_id !== input.parentId;
    const position = moved
      ? (await siblings(trx, input.parentId)).length + 1
      : undefined;
    await trx
      .updateTable('categories')
      .set({
        name,
        slug,
        parent_id: input.parentId,
        is_active: input.isActive,
        updated_at: now,
        ...(position === undefined ? {} : { position }),
      })
      .where('id', '=', id)
      .execute();
  } else {
    const position = (await siblings(trx, input.parentId)).length + 1;
    const row = await trx
      .insertInto('categories')
      .values({
        name,
        slug,
        parent_id: input.parentId,
        is_active: input.isActive,
        position,
        created_at: now,
        updated_at: now,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    id = row.id;
  }
  await ctx.audit('catalog.category_saved', id, {});
  return { ok: true, id };
}

/**
 * Moves a category to a zero-based position among its siblings. The group
 * is locked first, so concurrent moves keep positions dense and unique;
 * the last one wins. Returns the saved one-based position and group size.
 */
export async function moveCategory(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string; position: number; now: Date },
): Promise<CatalogResult<{ position: number; total: number }>> {
  const category = await trx
    .selectFrom('categories')
    .select(['id', 'parent_id'])
    .where('id', '=', input.id)
    .executeTakeFirst();
  if (!category) return refusal('form', MISSING);
  await lockGroup(trx, category.parent_id);
  const list = await siblings(trx, category.parent_id);
  const order = moveToPosition(
    list.map((row) => row.id),
    input.id,
    input.position,
  );
  for (const [index, id] of order.entries()) {
    // Renumbering keeps positions dense even after deletions.
    if (list.find((row) => row.id === id)?.position === index + 1) continue;
    await trx
      .updateTable('categories')
      .set({ position: index + 1, updated_at: input.now.toISOString() })
      .where('id', '=', id)
      .execute();
  }
  await ctx.audit('catalog.category_saved', input.id, {});
  return {
    ok: true,
    position: order.indexOf(input.id) + 1,
    total: order.length,
  };
}

export async function deleteCategory(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string },
): Promise<CatalogResult> {
  const category = await trx
    .selectFrom('categories')
    .select('id')
    .where('id', '=', input.id)
    .forUpdate()
    .executeTakeFirst();
  if (!category) return refusal('form', MISSING);
  const used = await trx
    .selectFrom('products')
    .select('id')
    .where('category_id', '=', input.id)
    .executeTakeFirst();
  if (used) return refusal('form', 'Esta categoria tem produtos.');
  const child = await trx
    .selectFrom('categories')
    .select('id')
    .where('parent_id', '=', input.id)
    .executeTakeFirst();
  if (child) return refusal('form', 'Esta categoria tem subcategorias.');
  await trx.deleteFrom('categories').where('id', '=', input.id).execute();
  await ctx.audit('catalog.category_deleted', input.id, {});
  return { ok: true };
}
