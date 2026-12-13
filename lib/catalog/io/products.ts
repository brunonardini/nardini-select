import 'server-only';

import { sql, type Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { changedFields, duplicateName } from '@/lib/catalog/logic/changes';
import { FACETS, type FacetSelection } from '@/lib/catalog/logic/facets';
import {
  STATUS_SLUGS,
  type ProductListQuery,
} from '@/lib/catalog/logic/list-query';
import { decimalText } from '@/lib/catalog/logic/numbers';
import type { NutrientKey } from '@/lib/catalog/logic/nutrients';
import {
  checkProductInput,
  NAME_MAX,
  type DosageRow,
  type LabelValues,
  type ProductInput,
  type ProductValues,
} from '@/lib/catalog/logic/product-input';
import { entityName } from '@/lib/catalog/logic/rules';
import type { ChecklistItem } from '@/lib/catalog/logic/status';
import {
  fold,
  RESERVED_SLUGS,
  slugify,
  uniqueSlug,
} from '@/lib/catalog/logic/text';
import {
  hasComponents,
  hasFit,
  hasLabel,
  isProductType,
  type ProductType,
} from '@/lib/catalog/logic/types';
import { getDatabase } from '@/lib/db/io/client';
import { isUuid } from '@/lib/users/logic/rules';

import {
  bumpVersion,
  lockProduct,
  MISSING_PRODUCT,
  productInUse,
  refreshSearchText,
  refusal,
  type CatalogResult,
  type VariantsInUse,
} from './shared';
import { loadChecklist } from './checklist';
import { copyComponents, loadComponents, type ComponentRow } from './kits';
import { copyImages, loadImages, mainImages, type ImageRow } from './images';
import { loadVariants, type VariantRow } from './variants';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

export type ProductCard = {
  id: string;
  name: string;
  brand: string;
  category: string;
  status: string;
  productType: string;
  minPrice: number | null;
  maxPrice: number | null;
  variantCount: number;
  image: { blobKey: string; altText: string } | null;
};

/** Each word must appear, so “kong classic” finds “Classic KONG”. */
function searchWords(search: string): string[] {
  return fold(search)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8)
    .map((word) => `%${word.replace(/[\\%_]/g, (char) => `\\${char}`)}%`);
}

export async function listProducts(
  ctx: AuthorizedContext,
  query: ProductListQuery,
): Promise<{ items: ProductCard[]; total: number; page: number }> {
  void ctx;
  const db = await getDatabase();
  const filtered = db
    .selectFrom('products')
    .innerJoin('brands', 'brands.id', 'products.brand_id')
    .innerJoin('categories', 'categories.id', 'products.category_id')
    .$if(query.status !== null, (q) =>
      q.where('products.status', '=', STATUS_SLUGS[query.status!]),
    )
    .$if(query.categoryId !== null, (q) =>
      q.where('products.category_id', '=', query.categoryId as string),
    )
    .$if(query.brandId !== null, (q) =>
      q.where('products.brand_id', '=', query.brandId as string),
    )
    .$if(query.type !== null, (q) =>
      q.where('products.product_type', '=', query.type as string),
    )
    .$if(query.search !== '', (q) =>
      q.where((eb) =>
        eb.and(
          searchWords(query.search).map((word) =>
            eb('products.search_text', 'like', word),
          ),
        ),
      ),
    );

  const count = await filtered
    .select((eb) => eb.fn.countAll<string>().as('total'))
    .executeTakeFirstOrThrow();
  const total = Number(count.total);
  const lastPage = Math.max(1, Math.ceil(total / query.pageSize));
  const page = Math.min(query.page, lastPage);
  const direction = query.direction;

  const rows = await filtered
    .select([
      'products.id',
      'products.name',
      'products.status',
      'products.product_type',
      'brands.name as brand',
      'categories.name as category',
    ])
    .select((eb) => [
      eb
        .selectFrom('product_variants')
        .select((sub) => sub.fn.min<number>('price_cents').as('min'))
        .whereRef('product_variants.product_id', '=', 'products.id')
        .where('product_variants.is_active', '=', true)
        .as('min_price'),
      eb
        .selectFrom('product_variants')
        .select((sub) => sub.fn.max<number>('price_cents').as('max'))
        .whereRef('product_variants.product_id', '=', 'products.id')
        .where('product_variants.is_active', '=', true)
        .as('max_price'),
      eb
        .selectFrom('product_variants')
        .select(eb.fn.countAll<string>().as('total'))
        .whereRef('product_variants.product_id', '=', 'products.id')
        .as('variant_count'),
    ])
    .$call((q) => {
      if (query.sort === 'nome') {
        return q.orderBy(sql`lower(products.name)`, direction);
      }
      if (query.sort === 'estado') {
        return q.orderBy(
          sql`case products.status when 'draft' then 0 when 'active' then 1 else 2 end`,
          direction,
        );
      }
      return q.orderBy('products.updated_at', direction);
    })
    .orderBy('products.id')
    .limit(query.pageSize)
    .offset((page - 1) * query.pageSize)
    .execute();
  const images = await mainImages(
    db,
    rows.map((row) => row.id),
  );

  return {
    total,
    page,
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      status: row.status,
      productType: row.product_type,
      minPrice: row.min_price === null ? null : Number(row.min_price),
      maxPrice: row.max_price === null ? null : Number(row.max_price),
      variantCount: Number(row.variant_count),
      image: images.get(row.id) ?? null,
    })),
  };
}

export type ProductDetail = {
  id: string;
  version: number;
  status: string;
  activatedAt: string | null;
  updatedAt: string;
  form: Omit<ProductInput, 'confirmTypeChange'>;
  variants: VariantRow[];
  /** What a kit is made of; empty for every other type. */
  components: ComponentRow[];
  images: ImageRow[];
  /** What the saved product lacks before it can go live. */
  checklist: ChecklistItem[];
};

const EMPTY_LABEL: LabelValues = {
  classification: null,
  composition: '',
  manufacturerName: null,
  manufacturerCnpj: null,
  usageNotes: null,
  storageAfterOpening: null,
  storageAfterOpeningHours: null,
  energyKcalPerKg: null,
  yieldDays: null,
  warnings: null,
};

/** The stored product as checked values, for change detection and copies. */
async function loadValues(
  db: Reader,
  id: string,
): Promise<ProductValues | null> {
  const product = await db
    .selectFrom('products')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();
  if (!product) return null;
  const type = (
    isProductType(product.product_type) ? product.product_type : 'outro'
  ) as ProductType;
  const [options, facetRows, label, nutrients, dosage, personalization] =
    await Promise.all([
      db
        .selectFrom('product_options')
        .select(['id', 'name'])
        .where('product_id', '=', id)
        .orderBy('position')
        .execute(),
      db
        .selectFrom('product_facets')
        .select(['facet_key', 'value_key'])
        .where('product_id', '=', id)
        .execute(),
      db
        .selectFrom('label_details')
        .selectAll()
        .where('product_id', '=', id)
        .executeTakeFirst(),
      db
        .selectFrom('food_nutrients')
        .select(['nutrient_key', 'value'])
        .where('product_id', '=', id)
        .orderBy('position')
        .execute(),
      db
        .selectFrom('dosage_rows')
        .selectAll()
        .where('product_id', '=', id)
        .orderBy('position')
        .execute(),
      db
        .selectFrom('personalization_fields')
        .select(['label', 'max_length', 'required'])
        .where('product_id', '=', id)
        .orderBy('position')
        .execute(),
    ]);

  const facets: FacetSelection = {};
  for (const facet of FACETS) {
    const values = facet.values
      .map((value) => value.key)
      .filter((value) =>
        facetRows.some(
          (row) => row.facet_key === facet.key && row.value_key === value,
        ),
      );
    if (values.length > 0) facets[facet.key] = values;
  }

  return {
    name: product.name,
    slug: product.slug,
    brandId: product.brand_id,
    categoryId: product.category_id,
    productType: type,
    description: product.description,
    curatorNote: product.curator_note,
    material: product.material,
    countryOfOrigin: product.country_of_origin,
    care: product.care,
    mapaRegistration: product.mapa_registration,
    madeToOrder: product.made_to_order,
    leadTimeDays: product.lead_time_days,
    returnable: product.returnable,
    options: options.map((option) => ({ id: option.id, name: option.name })),
    facets,
    label: hasLabel(type)
      ? label
        ? {
            classification: label.classification,
            composition: label.composition,
            manufacturerName: label.manufacturer_name,
            manufacturerCnpj: label.manufacturer_cnpj,
            usageNotes: label.usage_notes,
            storageAfterOpening: label.storage_after_opening,
            storageAfterOpeningHours: label.storage_after_opening_hours,
            energyKcalPerKg: label.energy_kcal_per_kg,
            yieldDays: label.yield_days,
            warnings: label.warnings,
          }
        : EMPTY_LABEL
      : null,
    nutrients: hasLabel(type)
      ? nutrients.map((row) => ({
          key: row.nutrient_key as NutrientKey,
          value: Number(row.value),
        }))
      : [],
    dosage: hasLabel(type)
      ? dosage.map((row) => ({
          weightMinKg: Number(row.weight_min_kg),
          weightMaxKg: Number(row.weight_max_kg),
          amountMin: Number(row.amount_min),
          amountMax: Number(row.amount_max),
          amountUnit: row.amount_unit as DosageRow['amountUnit'],
          lifeStage: row.life_stage as DosageRow['lifeStage'],
        }))
      : [],
    personalization: personalization.map((row) => ({
      label: row.label,
      maxLength: row.max_length,
      required: row.required,
    })),
  };
}

const text = (value: string | null) => value ?? '';
const num = (value: number | null) => decimalText(value);

/** Everything the edit page needs, with numbers as pt-BR text. */
export async function getProduct(
  ctx: AuthorizedContext,
  id: string,
): Promise<ProductDetail | null> {
  void ctx;
  const db = await getDatabase();
  const product = await db
    .selectFrom('products')
    .select(['id', 'version', 'status', 'activated_at', 'updated_at'])
    .where('id', '=', id)
    .executeTakeFirst();
  const values = product ? await loadValues(db, id) : null;
  if (!product || !values) return null;
  const label = values.label ?? EMPTY_LABEL;
  return {
    id,
    version: product.version,
    status: product.status,
    activatedAt: product.activated_at,
    updatedAt: product.updated_at,
    form: {
      id,
      version: product.version,
      name: values.name,
      slug: values.slug,
      brandId: values.brandId,
      categoryId: values.categoryId,
      productType: values.productType,
      description: values.description,
      curatorNote: values.curatorNote,
      material: text(values.material),
      countryOfOrigin: text(values.countryOfOrigin),
      care: text(values.care),
      mapaRegistration: text(values.mapaRegistration),
      madeToOrder: values.madeToOrder,
      leadTimeDays: num(values.leadTimeDays),
      returnable: values.returnable,
      options: values.options,
      facets: values.facets as Record<string, string[]>,
      label: {
        classification: text(label.classification),
        composition: label.composition,
        manufacturerName: text(label.manufacturerName),
        manufacturerCnpj: text(label.manufacturerCnpj),
        usageNotes: text(label.usageNotes),
        storageAfterOpening: text(label.storageAfterOpening),
        storageAfterOpeningHours: num(label.storageAfterOpeningHours),
        energyKcalPerKg: num(label.energyKcalPerKg),
        yieldDays: num(label.yieldDays),
        warnings: text(label.warnings),
      },
      nutrients: values.nutrients.map((row) => ({
        key: row.key,
        value: num(row.value),
      })),
      dosage: values.dosage.map((row) => ({
        weightMinKg: num(row.weightMinKg),
        weightMaxKg: num(row.weightMaxKg),
        amountMin: num(row.amountMin),
        amountMax: num(row.amountMax),
        amountUnit: row.amountUnit,
        lifeStage: text(row.lifeStage),
      })),
      personalization: values.personalization.map((row) => ({
        label: row.label,
        maxLength: String(row.maxLength),
        required: row.required,
      })),
    },
    variants: await loadVariants(db, id),
    components: await loadComponents(db, id),
    images: await loadImages(db, id),
    checklist: (await loadChecklist(db, id)) ?? [],
  };
}

async function freeSlug(
  trx: Transaction<DB>,
  name: string,
  except: string | null,
): Promise<string> {
  const base = slugify(name, 'produto');
  const rows = await trx
    .selectFrom('products')
    .select('slug')
    .where('slug', 'like', `${base}%`)
    .$if(except !== null, (q) => q.where('id', '<>', except as string))
    .execute();
  return uniqueSlug(base, new Set(rows.map((row) => row.slug)), RESERVED_SLUGS);
}

/** A draft from name, type, category and brand; the edit page does the rest. */
export async function createProduct(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: {
    name: string;
    productType: string;
    categoryId: string;
    brandId: string;
    now: Date;
  },
): Promise<CatalogResult<{ id: string }>> {
  const errors: Record<string, string> = {};
  const name = entityName(input.name, NAME_MAX);
  if (!name) errors.name = `Informe um nome de até ${NAME_MAX} caracteres.`;
  if (!isProductType(input.productType))
    errors.productType = 'Escolha um tipo.';
  // An empty or malformed id never reaches Postgres, which would reject it.
  const category = isUuid(input.categoryId)
    ? await trx
        .selectFrom('categories')
        .select('id')
        .where('id', '=', input.categoryId)
        .executeTakeFirst()
    : undefined;
  if (!category) errors.categoryId = 'Escolha uma categoria.';
  const brand = isUuid(input.brandId)
    ? await trx
        .selectFrom('brands')
        .select('id')
        .where('id', '=', input.brandId)
        .executeTakeFirst()
    : undefined;
  if (!brand) errors.brandId = 'Escolha uma marca.';
  if (!name || Object.keys(errors).length > 0) return { ok: false, errors };

  const now = input.now.toISOString();
  const row = await trx
    .insertInto('products')
    .values({
      name,
      slug: await freeSlug(trx, name, null),
      brand_id: input.brandId,
      category_id: input.categoryId,
      product_type: input.productType,
      status: 'draft',
      returnable: true,
      created_at: now,
      updated_at: now,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  await refreshSearchText(trx, [row.id]);
  await ctx.audit('catalog.product_created', row.id, {});
  return { ok: true, id: row.id };
}

async function writeOptions(
  trx: Transaction<DB>,
  productId: string,
  values: ProductValues,
): Promise<void> {
  const keep = values.options.flatMap((option) =>
    option.id ? [option.id] : [],
  );
  await trx
    .deleteFrom('product_options')
    .where('product_id', '=', productId)
    .$if(keep.length > 0, (q) => q.where('id', 'not in', keep))
    .execute();
  for (const [index, option] of values.options.entries()) {
    if (option.id) {
      await trx
        .updateTable('product_options')
        .set({ name: option.name, position: index + 1 })
        .where('id', '=', option.id)
        .where('product_id', '=', productId)
        .execute();
    } else {
      await trx
        .insertInto('product_options')
        .values({
          product_id: productId,
          name: option.name,
          position: index + 1,
        })
        .execute();
    }
  }
}

/** Replaces the rows that hang off a product with the checked values. */
async function writeDetails(
  trx: Transaction<DB>,
  productId: string,
  values: ProductValues,
): Promise<void> {
  await trx
    .deleteFrom('product_facets')
    .where('product_id', '=', productId)
    .execute();
  const facetRows = Object.entries(values.facets).flatMap(([key, list]) =>
    (list ?? []).map((value) => ({
      product_id: productId,
      facet_key: key,
      value_key: value,
    })),
  );
  if (facetRows.length > 0) {
    await trx.insertInto('product_facets').values(facetRows).execute();
  }

  await trx
    .deleteFrom('label_details')
    .where('product_id', '=', productId)
    .execute();
  await trx
    .deleteFrom('food_nutrients')
    .where('product_id', '=', productId)
    .execute();
  await trx
    .deleteFrom('dosage_rows')
    .where('product_id', '=', productId)
    .execute();
  if (values.label) {
    const label = values.label;
    await trx
      .insertInto('label_details')
      .values({
        product_id: productId,
        classification: label.classification,
        composition: label.composition,
        manufacturer_name: label.manufacturerName,
        manufacturer_cnpj: label.manufacturerCnpj,
        usage_notes: label.usageNotes,
        storage_after_opening: label.storageAfterOpening,
        storage_after_opening_hours: label.storageAfterOpeningHours,
        energy_kcal_per_kg: label.energyKcalPerKg,
        yield_days: label.yieldDays,
        warnings: label.warnings,
      })
      .execute();
    if (values.nutrients.length > 0) {
      await trx
        .insertInto('food_nutrients')
        .values(
          values.nutrients.map((row, index) => ({
            product_id: productId,
            nutrient_key: row.key,
            value: row.value,
            position: index + 1,
          })),
        )
        .execute();
    }
    if (values.dosage.length > 0) {
      await trx
        .insertInto('dosage_rows')
        .values(
          values.dosage.map((row, index) => ({
            product_id: productId,
            weight_min_kg: row.weightMinKg,
            weight_max_kg: row.weightMaxKg,
            amount_min: row.amountMin,
            amount_max: row.amountMax,
            amount_unit: row.amountUnit,
            life_stage: row.lifeStage,
            position: index + 1,
          })),
        )
        .execute();
    }
  }

  if (!hasFit(values.productType)) {
    await trx
      .deleteFrom('variant_fit')
      .where('variant_id', 'in', (eb) =>
        eb
          .selectFrom('product_variants')
          .select('id')
          .where('product_id', '=', productId),
      )
      .execute();
  }

  if (!hasComponents(values.productType)) {
    await trx
      .deleteFrom('kit_components')
      .where('kit_product_id', '=', productId)
      .execute();
  }

  await trx
    .deleteFrom('personalization_fields')
    .where('product_id', '=', productId)
    .execute();
  if (values.personalization.length > 0) {
    await trx
      .insertInto('personalization_fields')
      .values(
        values.personalization.map((row, index) => ({
          product_id: productId,
          label: row.label,
          max_length: row.maxLength,
          required: row.required,
          position: index + 1,
        })),
      )
      .execute();
  }
}

/** Saves the main form. Variants have their own action. */
export async function saveProduct(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: ProductInput & { now: Date },
  variantsInUse: VariantsInUse,
): Promise<CatalogResult<{ version: number }>> {
  const locked = await lockProduct(trx, input.id, input.version);
  if (!locked.ok) return locked.result;
  const product = locked.product;
  const before = await loadValues(trx, input.id);
  if (!before) return refusal('form', MISSING_PRODUCT);

  const [inUse, brands, categories] = await Promise.all([
    trx
      .selectFrom('variant_option_values')
      .select('option_id')
      .distinct()
      .where('product_id', '=', input.id)
      .execute(),
    trx.selectFrom('brands').select('id').execute(),
    trx.selectFrom('categories').select('id').execute(),
  ]);
  const checked = checkProductInput(input, {
    productType: before.productType,
    activatedAt: product.activated_at,
    options: before.options as { id: string; name: string }[],
    optionsInUse: new Set(inUse.map((row) => row.option_id)),
    brandIds: new Set(brands.map((row) => row.id)),
    categoryIds: new Set(categories.map((row) => row.id)),
  });
  if (!checked.ok) return { ok: false, errors: checked.errors };
  const values = checked.values;

  if (values.slug !== product.slug) {
    if (product.activated_at) {
      return refusal(
        'slug',
        'O endereço não muda depois que o produto foi ativado.',
      );
    }
    const taken = await trx
      .selectFrom('products')
      .select('id')
      .where('slug', '=', values.slug)
      .where('id', '<>', input.id)
      .executeTakeFirst();
    if (taken)
      return refusal('slug', 'Já existe um produto com este endereço.');
  }

  if (
    hasComponents(values.productType) !== hasComponents(before.productType) &&
    (await productInUse(trx, input.id, variantsInUse))
  ) {
    return refusal(
      'productType',
      'Este produto tem movimentos de estoque ou compras, então o tipo não muda para Kit nem de Kit.',
    );
  }

  const fields = changedFields(before, values);
  if (fields.length === 0) return { ok: true, version: product.version };

  await trx
    .updateTable('products')
    .set({
      name: values.name,
      slug: values.slug,
      brand_id: values.brandId,
      category_id: values.categoryId,
      product_type: values.productType,
      description: values.description,
      curator_note: values.curatorNote,
      material: values.material,
      country_of_origin: values.countryOfOrigin,
      care: values.care,
      mapa_registration: values.mapaRegistration,
      made_to_order: values.madeToOrder,
      lead_time_days: values.leadTimeDays,
      returnable: values.returnable,
    })
    .where('id', '=', input.id)
    .execute();
  await writeOptions(trx, input.id, values);
  await writeDetails(trx, input.id, values);
  await refreshSearchText(trx, [input.id]);
  const version = await bumpVersion(trx, input.id, input.now);
  await ctx.audit('catalog.product_updated', input.id, { fields });
  return { ok: true, version };
}

/**
 * A new draft named “Cópia de …” with copies of every row the product
 * owns. Variants lose SKU and GTIN, which must stay unique.
 */
export async function duplicateProduct(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string; now: Date },
): Promise<CatalogResult<{ id: string }>> {
  const source = await trx
    .selectFrom('products')
    .selectAll()
    .where('id', '=', input.id)
    .forShare()
    .executeTakeFirst();
  const values = source ? await loadValues(trx, input.id) : null;
  if (!source || !values) return refusal('form', MISSING_PRODUCT);

  const now = input.now.toISOString();
  const name = duplicateName(source.name, NAME_MAX);
  const copy = await trx
    .insertInto('products')
    .values({
      name,
      slug: await freeSlug(trx, name, null),
      brand_id: source.brand_id,
      category_id: source.category_id,
      product_type: source.product_type,
      status: 'draft',
      description: source.description,
      curator_note: source.curator_note,
      material: source.material,
      country_of_origin: source.country_of_origin,
      care: source.care,
      mapa_registration: source.mapa_registration,
      lead_time_days: source.lead_time_days,
      made_to_order: source.made_to_order,
      returnable: source.returnable,
      created_at: now,
      updated_at: now,
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  await writeDetails(trx, copy.id, { ...values, options: [] });

  const optionIds = new Map<string, string>();
  const options = await trx
    .selectFrom('product_options')
    .selectAll()
    .where('product_id', '=', input.id)
    .execute();
  for (const option of options) {
    const row = await trx
      .insertInto('product_options')
      .values({
        product_id: copy.id,
        name: option.name,
        position: option.position,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    optionIds.set(option.id, row.id);
  }
  const valueIds = new Map<string, string>();
  const optionValues = await trx
    .selectFrom('product_option_values')
    .selectAll()
    .where('product_id', '=', input.id)
    .execute();
  for (const value of optionValues) {
    const row = await trx
      .insertInto('product_option_values')
      .values({
        option_id: optionIds.get(value.option_id) as string,
        product_id: copy.id,
        value: value.value,
        position: value.position,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    valueIds.set(value.id, row.id);
  }

  const variants = await trx
    .selectFrom('product_variants')
    .selectAll()
    .where('product_id', '=', input.id)
    .orderBy('position')
    .execute();
  const variantIds = new Map<string, string>();
  for (const variant of variants) {
    const { id: sourceId, product_id: _product, ...rest } = variant;
    void _product;
    const row = await trx
      .insertInto('product_variants')
      .values({
        ...rest,
        product_id: copy.id,
        sku: null,
        gtin: null,
        created_at: now,
        updated_at: now,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    variantIds.set(sourceId, row.id);
    const links = await trx
      .selectFrom('variant_option_values')
      .selectAll()
      .where('variant_id', '=', sourceId)
      .execute();
    if (links.length > 0) {
      await trx
        .insertInto('variant_option_values')
        .values(
          links.map((link) => ({
            variant_id: row.id,
            option_id: optionIds.get(link.option_id) as string,
            option_value_id: valueIds.get(link.option_value_id) as string,
            product_id: copy.id,
          })),
        )
        .execute();
    }
    const fit = await trx
      .selectFrom('variant_fit')
      .selectAll()
      .where('variant_id', '=', sourceId)
      .executeTakeFirst();
    if (fit) {
      await trx
        .insertInto('variant_fit')
        .values({ ...fit, variant_id: row.id })
        .execute();
    }
  }

  await copyComponents(trx, { sourceId: input.id, copyId: copy.id });
  await copyImages(trx, {
    sourceId: input.id,
    copyId: copy.id,
    variantIds,
    now: input.now,
  });

  await refreshSearchText(trx, [copy.id]);
  await ctx.audit('catalog.product_duplicated', copy.id, {
    source_id: input.id,
  });
  return { ok: true, id: copy.id };
}
