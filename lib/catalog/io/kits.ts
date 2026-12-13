import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import {
  checkKitComponent,
  componentAvailable,
  componentTitle,
  type KitComponentInput,
} from '@/lib/catalog/logic/kits';
import { getDatabase } from '@/lib/db/io/client';

import {
  bumpVersion,
  lockProduct,
  refusal,
  type CatalogResult,
} from './shared';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

export type ComponentRow = {
  variantId: string;
  title: string;
  sku: string | null;
  quantity: number;
  available: boolean;
};

export type ComponentChoice = { id: string; title: string };

/** Display titles of variants, with their option values in order. */
export async function variantTitles(
  db: Reader,
  variants: readonly { id: string; name: string }[],
): Promise<Map<string, string>> {
  if (variants.length === 0) return new Map();
  const links = await db
    .selectFrom('variant_option_values')
    .innerJoin(
      'product_options',
      'product_options.id',
      'variant_option_values.option_id',
    )
    .innerJoin(
      'product_option_values',
      'product_option_values.id',
      'variant_option_values.option_value_id',
    )
    .select([
      'variant_option_values.variant_id',
      'product_options.name',
      'product_option_values.value',
    ])
    .where(
      'variant_option_values.variant_id',
      'in',
      variants.map((variant) => variant.id),
    )
    .orderBy('product_options.position')
    .execute();
  const options = new Map<string, { name: string; value: string }[]>();
  for (const { variant_id: id, name, value } of links) {
    options.set(id, [...(options.get(id) ?? []), { name, value }]);
  }
  return new Map(
    variants.map((variant) => [
      variant.id,
      componentTitle(variant.name, options.get(variant.id) ?? []),
    ]),
  );
}

export async function loadComponents(
  db: Reader,
  kitId: string,
): Promise<ComponentRow[]> {
  const rows = await db
    .selectFrom('kit_components')
    .innerJoin(
      'product_variants',
      'product_variants.id',
      'kit_components.variant_id',
    )
    .innerJoin('products', 'products.id', 'product_variants.product_id')
    .select([
      'product_variants.id',
      'product_variants.sku',
      'product_variants.is_active',
      'products.name',
      'products.status',
      'kit_components.quantity',
    ])
    .where('kit_components.kit_product_id', '=', kitId)
    .orderBy('products.name')
    .orderBy('product_variants.position')
    .orderBy('product_variants.id')
    .execute();
  const titles = await variantTitles(db, rows);
  return rows.map((row) => ({
    variantId: row.id,
    title: titles.get(row.id) as string,
    sku: row.sku,
    quantity: row.quantity,
    available: componentAvailable({
      variantActive: row.is_active,
      productStatus: row.status,
    }),
  }));
}

/** Every variant a kit can take: active, of an active product, not a kit. */
export async function listComponentChoices(
  ctx: AuthorizedContext,
): Promise<ComponentChoice[]> {
  void ctx;
  const db = await getDatabase();
  const rows = await db
    .selectFrom('product_variants')
    .innerJoin('products', 'products.id', 'product_variants.product_id')
    .select(['product_variants.id', 'products.name'])
    .where('product_variants.is_active', '=', true)
    .where('products.status', '=', 'active')
    .where('products.product_type', '<>', 'kit')
    .orderBy('products.name')
    .orderBy('product_variants.position')
    .orderBy('product_variants.id')
    .execute();
  const titles = await variantTitles(db, rows);
  return rows.map((row) => ({
    id: row.id,
    title: titles.get(row.id) as string,
  }));
}

/**
 * Names of the active kits that hold a variant, or any variant of a
 * product. Call it while the component's product is locked: a kit that
 * goes live takes a share lock on that row first (`checkPublication`).
 */
export async function activeKitsUsing(
  trx: Transaction<DB>,
  target: { variantId: string } | { productId: string },
): Promise<string[]> {
  const rows = await trx
    .selectFrom('kit_components')
    .innerJoin('products', 'products.id', 'kit_components.kit_product_id')
    .innerJoin(
      'product_variants',
      'product_variants.id',
      'kit_components.variant_id',
    )
    .select('products.name')
    .distinct()
    .where('products.status', '=', 'active')
    .where((eb) =>
      'variantId' in target
        ? eb('kit_components.variant_id', '=', target.variantId)
        : eb('product_variants.product_id', '=', target.productId),
    )
    .orderBy('products.name')
    .execute();
  return rows.map((row) => row.name);
}

/** Adds a component to a kit, or changes the quantity of one. */
export async function saveComponent(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: KitComponentInput & { now: Date },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const components = await trx
    .selectFrom('kit_components')
    .select('variant_id')
    .where('kit_product_id', '=', input.productId)
    .execute();
  // An empty id never reaches Postgres, which would reject it.
  const variant = input.variantId
    ? await trx
        .selectFrom('product_variants')
        .innerJoin('products', 'products.id', 'product_variants.product_id')
        .select([
          'product_variants.is_active',
          'products.status',
          'products.product_type',
        ])
        .where('product_variants.id', '=', input.variantId)
        .executeTakeFirst()
    : undefined;
  const checked = checkKitComponent(input, {
    productType: locked.product.product_type,
    components: components.map((row) => row.variant_id),
    variant: variant
      ? {
          productType: variant.product_type,
          productStatus: variant.status,
          variantActive: variant.is_active,
        }
      : null,
  });
  if (!checked.ok) return { ok: false, errors: checked.errors };

  await trx
    .insertInto('kit_components')
    .values({
      kit_product_id: input.productId,
      variant_id: input.variantId,
      quantity: checked.quantity,
    })
    .onConflict((conflict) =>
      conflict
        .columns(['kit_product_id', 'variant_id'])
        .doUpdateSet({ quantity: checked.quantity }),
    )
    .execute();
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.kit_component_saved', input.productId, {
    variant_id: input.variantId,
  });
  return { ok: true, version };
}

export async function removeComponent(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { productId: string; version: number; variantId: string; now: Date },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const deleted = await trx
    .deleteFrom('kit_components')
    .where('kit_product_id', '=', input.productId)
    .where('variant_id', '=', input.variantId)
    .executeTakeFirst();
  if (Number(deleted.numDeletedRows) === 0) {
    return refusal('form', 'Componente não encontrado. Recarregue a página.');
  }
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.kit_component_removed', input.productId, {
    variant_id: input.variantId,
  });
  return { ok: true, version };
}

/** A duplicated kit points at the same variants. */
export async function copyComponents(
  trx: Transaction<DB>,
  input: { sourceId: string; copyId: string },
): Promise<void> {
  const rows = await trx
    .selectFrom('kit_components')
    .select(['variant_id', 'quantity'])
    .where('kit_product_id', '=', input.sourceId)
    .execute();
  if (rows.length === 0) return;
  await trx
    .insertInto('kit_components')
    .values(rows.map((row) => ({ ...row, kit_product_id: input.copyId })))
    .execute();
}
