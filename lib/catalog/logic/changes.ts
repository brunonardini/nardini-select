import type { ProductValues } from './product-input';

/**
 * Field and section names the audit event `catalog.product_updated`
 * records. `type` stays for events stored while a draft's type could
 * still change.
 */
export const PRODUCT_FIELDS = [
  'name',
  'slug',
  'brand',
  'category',
  'type',
  'description',
  'curator_note',
  'material',
  'origin',
  'care',
  'registration',
  'made_to_order',
  'options',
  'facets',
  'label',
  'nutrients',
  'dosage',
  'personalization',
] as const;

export type ProductField = (typeof PRODUCT_FIELDS)[number];

const READERS: Record<ProductField, (values: ProductValues) => unknown> = {
  name: (v) => v.name,
  slug: (v) => v.slug,
  brand: (v) => v.brandId,
  category: (v) => v.categoryId,
  type: (v) => v.productType,
  description: (v) => v.description,
  curator_note: (v) => v.curatorNote,
  material: (v) => v.material,
  origin: (v) => v.countryOfOrigin,
  care: (v) => v.care,
  registration: (v) => v.mapaRegistration,
  made_to_order: (v) => [v.madeToOrder, v.leadTimeDays, v.returnable],
  options: (v) => v.options,
  facets: (v) => v.facets,
  label: (v) => v.label,
  nutrients: (v) => v.nutrients,
  dosage: (v) => v.dosage,
  personalization: (v) => v.personalization,
};

/** Fields whose saved value differs, in catalog order. */
export function changedFields(
  before: ProductValues,
  after: ProductValues,
): ProductField[] {
  return PRODUCT_FIELDS.filter(
    (field) =>
      JSON.stringify(READERS[field](before)) !==
      JSON.stringify(READERS[field](after)),
  );
}

/** Name of a duplicated product, within the name limit. */
export function duplicateName(name: string, max = 120): string {
  return `Cópia de ${name}`.slice(0, max).trimEnd();
}

export const STALE_MESSAGE =
  'Este produto foi alterado por outra pessoa. Recarregue a página.';
