import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { usedByKitsMessage } from '@/lib/catalog/logic/kits';
import { decimalText } from '@/lib/catalog/logic/numbers';
import { fold } from '@/lib/catalog/logic/text';
import { isProductType } from '@/lib/catalog/logic/types';
import {
  checkVariantInput,
  variantTitle,
  type VariantInput,
} from '@/lib/catalog/logic/variant-input';

import type { getDatabase } from '@/lib/db/io/client';

import { activeKitsUsing } from './kits';
import {
  bumpVersion,
  deleteUnusedOptionValues,
  lockProduct,
  refreshSearchText,
  refusal,
  type CatalogResult,
  type VariantsInUse,
} from './shared';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

/** The variant fields the dialog edits, as text. */
export type VariantForm = Omit<
  VariantInput,
  'productId' | 'version' | 'variantId'
>;

export type VariantRow = {
  id: string;
  title: string;
  form: VariantForm;
};

const num = (value: number | string | null) => decimalText(value);

export async function loadVariants(
  db: Reader,
  productId: string,
): Promise<VariantRow[]> {
  const [options, variants, links, fits] = await Promise.all([
    db
      .selectFrom('product_options')
      .select(['id', 'name'])
      .where('product_id', '=', productId)
      .orderBy('position')
      .execute(),
    db
      .selectFrom('product_variants')
      .selectAll()
      .where('product_id', '=', productId)
      .orderBy('position')
      .execute(),
    db
      .selectFrom('variant_option_values')
      .innerJoin(
        'product_option_values',
        'product_option_values.id',
        'variant_option_values.option_value_id',
      )
      .select([
        'variant_option_values.variant_id',
        'variant_option_values.option_id',
        'product_option_values.value',
      ])
      .where('variant_option_values.product_id', '=', productId)
      .execute(),
    db
      .selectFrom('variant_fit')
      .innerJoin(
        'product_variants',
        'product_variants.id',
        'variant_fit.variant_id',
      )
      .selectAll('variant_fit')
      .where('product_variants.product_id', '=', productId)
      .execute(),
  ]);
  return variants.map((variant) => {
    const optionValues = Object.fromEntries(
      links
        .filter((link) => link.variant_id === variant.id)
        .map((link) => [link.option_id, link.value]),
    );
    const fit = fits.find((row) => row.variant_id === variant.id);
    return {
      id: variant.id,
      title: variantTitle(options, optionValues),
      form: {
        optionValues,
        sku: variant.sku ?? '',
        gtin: variant.gtin ?? '',
        priceCents: variant.price_cents,
        unitsPerPack: String(variant.units_per_pack),
        netContent: num(variant.net_content),
        netContentUnit: variant.net_content_unit ?? '',
        dogWeightMinKg: num(variant.dog_weight_min_kg),
        dogWeightMaxKg: num(variant.dog_weight_max_kg),
        lengthCm: num(variant.length_cm),
        widthCm: num(variant.width_cm),
        heightCm: num(variant.height_cm),
        capacityMl: num(variant.capacity_ml),
        shippingWeightG: num(variant.shipping_weight_g),
        boxLengthMm: num(variant.box_length_mm),
        boxWidthMm: num(variant.box_width_mm),
        boxHeightMm: num(variant.box_height_mm),
        isActive: variant.is_active,
        fit: {
          neckMinCm: num(fit?.neck_min_cm ?? null),
          neckMaxCm: num(fit?.neck_max_cm ?? null),
          chestMinCm: num(fit?.chest_min_cm ?? null),
          chestMaxCm: num(fit?.chest_max_cm ?? null),
          backMinCm: num(fit?.back_min_cm ?? null),
          backMaxCm: num(fit?.back_max_cm ?? null),
        },
      },
    };
  });
}

const MISSING_VARIANT = 'Variante não encontrada. Recarregue a página.';

/** Creates or updates one variant and the option values it points to. */
export async function saveVariant(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: VariantInput & { now: Date },
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  const product = locked.product;
  const productId = product.id;

  const variants = await trx
    .selectFrom('product_variants')
    .select(['id', 'price_cents', 'is_active'])
    .where('product_id', '=', productId)
    .execute();
  const existing = input.variantId
    ? variants.find((variant) => variant.id === input.variantId)
    : undefined;
  if (input.variantId && !existing) return refusal('form', MISSING_VARIANT);

  const options = await trx
    .selectFrom('product_options')
    .select(['id', 'name'])
    .where('product_id', '=', productId)
    .orderBy('position')
    .execute();
  const links = await trx
    .selectFrom('variant_option_values')
    .innerJoin(
      'product_option_values',
      'product_option_values.id',
      'variant_option_values.option_value_id',
    )
    .select([
      'variant_option_values.variant_id',
      'variant_option_values.option_id',
      'product_option_values.value',
    ])
    .where('variant_option_values.product_id', '=', productId)
    .execute();
  const others = variants
    .filter((variant) => variant.id !== input.variantId)
    .map((variant) =>
      Object.fromEntries(
        links
          .filter((link) => link.variant_id === variant.id)
          .map((link) => [link.option_id, link.value]),
      ),
    );

  const checked = checkVariantInput(input, {
    productType: isProductType(product.product_type)
      ? product.product_type
      : 'outro',
    options,
    others,
    count: variants.length,
    isNew: !input.variantId,
  });
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const values = checked.values;

  if (existing?.is_active && !values.isActive) {
    const kits = await activeKitsUsing(trx, { variantId: existing.id });
    if (kits.length > 0) {
      return refusal('form', usedByKitsMessage('variant', kits));
    }
  }

  // Checked first: a unique violation would abort the whole transaction.
  for (const key of ['sku', 'gtin'] as const) {
    const value = values[key];
    if (!value) continue;
    const taken = await trx
      .selectFrom('product_variants')
      .select('id')
      .where(key, '=', value)
      .$if(Boolean(input.variantId), (q) =>
        q.where('id', '<>', input.variantId as string),
      )
      .executeTakeFirst();
    if (taken) {
      return refusal(
        key,
        key === 'sku'
          ? 'Este SKU já está em uso.'
          : 'Este código de barras já está em uso.',
      );
    }
  }

  const row = {
    sku: values.sku,
    gtin: values.gtin,
    price_cents: values.priceCents,
    units_per_pack: values.unitsPerPack,
    net_content: values.netContent,
    net_content_unit: values.netContentUnit,
    dog_weight_min_kg: values.dogWeightMinKg,
    dog_weight_max_kg: values.dogWeightMaxKg,
    length_cm: values.lengthCm,
    width_cm: values.widthCm,
    height_cm: values.heightCm,
    capacity_ml: values.capacityMl,
    shipping_weight_g: values.shippingWeightG,
    box_length_mm: values.boxLengthMm,
    box_width_mm: values.boxWidthMm,
    box_height_mm: values.boxHeightMm,
    is_active: values.isActive,
    updated_at: input.now.toISOString(),
  };
  let variantId = input.variantId;
  if (variantId) {
    await trx
      .updateTable('product_variants')
      .set(row)
      .where('id', '=', variantId)
      .execute();
  } else {
    const inserted = await trx
      .insertInto('product_variants')
      .values({
        ...row,
        product_id: productId,
        position: variants.length + 1,
        created_at: input.now.toISOString(),
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    variantId = inserted.id;
  }

  await trx
    .deleteFrom('variant_option_values')
    .where('variant_id', '=', variantId)
    .execute();
  for (const { optionId, value } of values.optionValues) {
    const stored = await trx
      .selectFrom('product_option_values')
      .select(['id', 'value'])
      .where('option_id', '=', optionId)
      .where('product_id', '=', productId)
      .orderBy('position')
      .execute();
    let valueId = stored.find((item) => fold(item.value) === fold(value))?.id;
    if (!valueId) {
      const inserted = await trx
        .insertInto('product_option_values')
        .values({
          option_id: optionId,
          product_id: productId,
          value,
          position: stored.length + 1,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      valueId = inserted.id;
    }
    await trx
      .insertInto('variant_option_values')
      .values({
        variant_id: variantId,
        option_id: optionId,
        option_value_id: valueId,
        product_id: productId,
      })
      .execute();
  }
  await deleteUnusedOptionValues(trx, productId);

  await trx
    .deleteFrom('variant_fit')
    .where('variant_id', '=', variantId)
    .execute();
  if (values.fit && Object.values(values.fit).some((value) => value !== null)) {
    await trx
      .insertInto('variant_fit')
      .values({
        variant_id: variantId,
        neck_min_cm: values.fit.neckMinCm,
        neck_max_cm: values.fit.neckMaxCm,
        chest_min_cm: values.fit.chestMinCm,
        chest_max_cm: values.fit.chestMaxCm,
        back_min_cm: values.fit.backMinCm,
        back_max_cm: values.fit.backMaxCm,
      })
      .execute();
  }

  await refreshSearchText(trx, [productId]);
  const version = await bumpVersion(trx, productId, input.now);
  await ctx.audit('catalog.variant_saved', productId, {
    variant_id: variantId,
  });
  if (existing && existing.price_cents !== values.priceCents) {
    await ctx.audit('catalog.variant_price_changed', productId, {
      variant_id: variantId,
      from_cents: existing.price_cents,
      to_cents: values.priceCents,
    });
  }
  if (existing?.is_active && !values.isActive) {
    await ctx.audit('catalog.variant_deactivated', productId, {
      variant_id: variantId,
    });
  }
  return { ok: true, version };
}

/**
 * Deletes a variant of a product that was never active. Once a product
 * was active, its variants are deactivated instead.
 */
export async function removeVariant(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { productId: string; version: number; variantId: string; now: Date },
  inUse: VariantsInUse,
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.productId, input.version);
  if (!locked.ok) return locked.result;
  if (locked.product.activated_at) {
    return refusal(
      'form',
      'Este produto já foi ativado, então a variante não pode ser excluída. Desative a variante.',
    );
  }
  if (await inUse(trx, [input.variantId])) {
    return refusal(
      'form',
      'Esta variante tem movimentos de estoque ou compras e não pode ser excluída. Desative a variante.',
    );
  }
  const deleted = await trx
    .deleteFrom('product_variants')
    .where('id', '=', input.variantId)
    .where('product_id', '=', input.productId)
    .executeTakeFirst();
  if (Number(deleted.numDeletedRows) === 0)
    return refusal('form', MISSING_VARIANT);
  await deleteUnusedOptionValues(trx, input.productId);
  await refreshSearchText(trx, [input.productId]);
  const version = await bumpVersion(trx, input.productId, input.now);
  await ctx.audit('catalog.variant_removed', input.productId, {
    variant_id: input.variantId,
  });
  return { ok: true, version };
}
