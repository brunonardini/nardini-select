import { facetLabel, facetsFor, type FacetSelection } from './facets';
import type { ProductValues } from './product-input';
import { hasComponents, hasFit, hasLabel, type ProductType } from './types';

/** Field and section names the audit event `catalog.product_updated` records. */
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

/**
 * What a draft loses when its type changes, in pt-BR, so the
 * confirmation can name it. Empty when nothing is lost.
 */
export function typeChangeLosses(
  from: ProductType,
  to: ProductType,
  data: {
    label: boolean;
    fit: boolean;
    components: boolean;
    facets: FacetSelection;
  },
): string[] {
  const losses: string[] = [];
  if (data.label && hasLabel(from) && !hasLabel(to)) {
    losses.push('Rótulo e dosagem');
  }
  if (data.fit && hasFit(from) && !hasFit(to)) {
    losses.push('Medidas do corpo das variantes');
  }
  if (data.components && hasComponents(from) && !hasComponents(to)) {
    losses.push('Componentes do kit');
  }
  const kept = facetsFor(to).map((facet) => facet.key as string);
  for (const [key, values] of Object.entries(data.facets)) {
    if (values && values.length > 0 && !kept.includes(key)) {
      losses.push(`Indicação: ${facetLabel(key)}`);
    }
  }
  return losses;
}

/**
 * What the edit form would lose on a type change: label fields count
 * when any is filled; `saved` tells whether any variant has measurements
 * and whether the kit has components.
 */
export function formLosses(
  from: ProductType,
  to: ProductType,
  form: {
    label: Record<string, string>;
    nutrients: readonly { value: string }[];
    dosage: readonly unknown[];
    facets: FacetSelection;
  },
  saved: { fit: boolean; components: boolean },
): string[] {
  const label =
    Object.values(form.label).some((value) => value.trim() !== '') ||
    form.nutrients.some((row) => row.value.trim() !== '') ||
    form.dosage.length > 0;
  return typeChangeLosses(from, to, { label, ...saved, facets: form.facets });
}

/** Name of a duplicated product, within the name limit. */
export function duplicateName(name: string, max = 120): string {
  return `Cópia de ${name}`.slice(0, max).trimEnd();
}

export const STALE_MESSAGE =
  'Este produto foi alterado por outra pessoa. Recarregue a página.';
