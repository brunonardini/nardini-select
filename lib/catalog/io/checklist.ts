import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { FacetSelection } from '@/lib/catalog/logic/facets';
import { componentAvailable } from '@/lib/catalog/logic/kits';
import {
  publicationChecklist,
  type ChecklistItem,
} from '@/lib/catalog/logic/status';
import { isProductType, type ProductType } from '@/lib/catalog/logic/types';
import type { getDatabase } from '@/lib/db/io/client';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

const num = (value: number | string | null) =>
  value === null ? null : Number(value);

/** The checklist of the saved product, or null when it does not exist. */
export async function loadChecklist(
  db: Reader,
  productId: string,
): Promise<ChecklistItem[] | null> {
  const product = await db
    .selectFrom('products')
    .select(['product_type', 'curator_note', 'made_to_order', 'lead_time_days'])
    .where('id', '=', productId)
    .executeTakeFirst();
  if (!product) return null;
  const [
    facets,
    label,
    options,
    variants,
    fits,
    components,
    images,
    personalization,
  ] = await Promise.all([
    db
      .selectFrom('product_facets')
      .select(['facet_key', 'value_key'])
      .where('product_id', '=', productId)
      .execute(),
    db
      .selectFrom('label_details')
      .select(['classification', 'composition'])
      .where('product_id', '=', productId)
      .executeTakeFirst(),
    db
      .selectFrom('product_options')
      .select('name')
      .where('product_id', '=', productId)
      .execute(),
    db
      .selectFrom('product_variants')
      .selectAll()
      .where('product_id', '=', productId)
      .execute(),
    db
      .selectFrom('variant_fit')
      .innerJoin(
        'product_variants',
        'product_variants.id',
        'variant_fit.variant_id',
      )
      .select('variant_fit.variant_id')
      .where('product_variants.product_id', '=', productId)
      .execute(),
    db
      .selectFrom('kit_components')
      .innerJoin(
        'product_variants',
        'product_variants.id',
        'kit_components.variant_id',
      )
      .innerJoin('products', 'products.id', 'product_variants.product_id')
      .select([
        'kit_components.quantity',
        'product_variants.is_active',
        'products.status',
      ])
      .where('kit_components.kit_product_id', '=', productId)
      .execute(),
    db
      .selectFrom('product_images')
      .select('alt_text')
      .where('product_id', '=', productId)
      .execute(),
    db
      .selectFrom('personalization_fields')
      .select((eb) => eb.fn.countAll<string>().as('total'))
      .where('product_id', '=', productId)
      .executeTakeFirstOrThrow(),
  ]);

  const selection: Record<string, string[]> = {};
  for (const row of facets) {
    (selection[row.facet_key] ??= []).push(row.value_key);
  }
  const fitted = new Set(fits.map((row) => row.variant_id));
  return publicationChecklist({
    productType: (isProductType(product.product_type)
      ? product.product_type
      : 'outro') as ProductType,
    curatorNote: product.curator_note,
    facets: selection as FacetSelection,
    label: label ?? null,
    optionNames: options.map((option) => option.name),
    variants: variants.map((variant) => ({
      isActive: variant.is_active,
      sku: variant.sku,
      priceCents: variant.price_cents,
      netContent: num(variant.net_content),
      dogWeightMinKg: num(variant.dog_weight_min_kg),
      dogWeightMaxKg: num(variant.dog_weight_max_kg),
      shippingWeightG: num(variant.shipping_weight_g),
      boxLengthMm: num(variant.box_length_mm),
      boxWidthMm: num(variant.box_width_mm),
      boxHeightMm: num(variant.box_height_mm),
      hasFit: fitted.has(variant.id),
    })),
    components: components.map((row) => ({
      quantity: row.quantity,
      available: componentAvailable({
        variantActive: row.is_active,
        productStatus: row.status,
      }),
    })),
    images: images.map((image) => ({ altText: image.alt_text })),
    personalizationCount: Number(personalization.total),
    madeToOrder: product.made_to_order,
    leadTimeDays: product.lead_time_days,
  });
}

/**
 * The checklist inside a save. For a kit it first takes a share lock on
 * the components' products, so none can be archived or lose a variant
 * between this check and the commit.
 */
export async function checkPublication(
  trx: Transaction<DB>,
  productId: string,
): Promise<ChecklistItem[]> {
  await trx
    .selectFrom('products')
    .select('id')
    .where('id', 'in', (eb) =>
      eb
        .selectFrom('kit_components')
        .innerJoin(
          'product_variants',
          'product_variants.id',
          'kit_components.variant_id',
        )
        .select('product_variants.product_id')
        .where('kit_components.kit_product_id', '=', productId),
    )
    .orderBy('id')
    .forShare()
    .execute();
  return (await loadChecklist(trx, productId)) ?? [];
}
