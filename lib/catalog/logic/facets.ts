import type { ProductType } from './types';

type FacetDefinition = {
  key: string;
  label: string;
  multi: boolean;
  /** Value that excludes every other one (“Todos os portes”). */
  exclusive?: string;
  /** Types that use the facet; every type when omitted. */
  types?: readonly ProductType[];
  description?: string;
  values: readonly { key: string; label: string }[];
};

/**
 * Facet keys and values with their pt-BR labels. Rows in `product_facets`
 * hold only these keys. Removing a value follows expand/contract: stop
 * offering it first, delete its rows in the next release.
 */
export const FACETS = [
  {
    key: 'porte',
    label: 'Porte',
    multi: true,
    exclusive: 'todos',
    values: [
      { key: 'mini', label: 'Mini (até 5 kg)' },
      { key: 'pequeno', label: 'Pequeno (acima de 5 até 10 kg)' },
      { key: 'medio', label: 'Médio (acima de 10 até 25 kg)' },
      { key: 'grande', label: 'Grande (acima de 25 até 45 kg)' },
      { key: 'gigante', label: 'Gigante (acima de 45 kg)' },
      { key: 'todos', label: 'Todos os portes' },
    ],
  },
  {
    key: 'fase_vida',
    label: 'Fase de vida',
    multi: true,
    exclusive: 'todas',
    values: [
      { key: 'filhote', label: 'Filhote' },
      { key: 'adulto', label: 'Adulto' },
      { key: 'senior', label: 'Sênior' },
      { key: 'todas', label: 'Todas as fases' },
    ],
  },
  {
    key: 'uso',
    label: 'Uso',
    multi: true,
    values: [
      { key: 'adestramento', label: 'Adestramento' },
      { key: 'passeio', label: 'Passeio' },
      { key: 'enriquecimento', label: 'Enriquecimento' },
      { key: 'mastigacao', label: 'Mastigação' },
      { key: 'alimentacao', label: 'Alimentação' },
      { key: 'higiene', label: 'Higiene' },
      { key: 'descanso', label: 'Descanso' },
    ],
  },
  {
    key: 'mastigacao',
    label: 'Intensidade de mastigação',
    multi: false,
    types: ['brinquedo'],
    values: [
      { key: 'leve', label: 'Leve' },
      { key: 'moderada', label: 'Moderada' },
      { key: 'forte', label: 'Forte' },
    ],
  },
  {
    key: 'tipo_alimento',
    label: 'Tipo de alimento',
    multi: false,
    types: ['alimento'],
    values: [
      { key: 'refeicao', label: 'Refeição natural' },
      { key: 'petisco', label: 'Petisco' },
      { key: 'mastigavel', label: 'Mastigável' },
      { key: 'recheio', label: 'Recheio para brinquedo' },
    ],
  },
  {
    key: 'indicacao',
    label: 'Indicação do fabricante',
    multi: true,
    types: ['alimento', 'bem-estar'],
    description: 'Marque só o que a embalagem informa.',
    values: [
      { key: 'monoproteica', label: 'Monoproteica' },
      { key: 'hiperproteica', label: 'Hiperproteica' },
      { key: 'baixa_gordura', label: 'Baixa gordura' },
      { key: 'sem_graos', label: 'Sem grãos' },
      { key: 'pele_sensivel', label: 'Pele sensível' },
      { key: 'digestao_sensivel', label: 'Digestão sensível' },
      { key: 'dental', label: 'Dental' },
      { key: 'pele_pelos', label: 'Pele e pelos' },
      { key: 'articulacoes', label: 'Articulações' },
      { key: 'controle_peso', label: 'Controle de peso' },
      { key: 'calma', label: 'Calma' },
      { key: 'reducao_fosforo', label: 'Redução de fósforo' },
    ],
  },
] as const satisfies readonly FacetDefinition[];

type FacetKey = (typeof FACETS)[number]['key'];

export type FacetSelection = Partial<Record<FacetKey, string[]>>;

/** Facets the form shows for a type, in catalog order. */
export function facetsFor(type: ProductType): readonly FacetDefinition[] {
  return FACETS.filter(
    (facet: FacetDefinition) => !facet.types || facet.types.includes(type),
  );
}

export function facetLabel(key: string): string {
  return FACETS.find((facet) => facet.key === key)?.label ?? key;
}

/**
 * Checks a submitted selection for a type: known keys and values, one
 * value for single facets, and an exclusive value alone. Returns the
 * selection in catalog order, or an error per facet.
 */
export function checkFacets(
  type: ProductType,
  submitted: Record<string, readonly string[]>,
):
  | { ok: true; facets: FacetSelection }
  | { ok: false; errors: Record<string, string> } {
  const allowed = facetsFor(type);
  const errors: Record<string, string> = {};
  const facets: FacetSelection = {};
  for (const [key, values] of Object.entries(submitted)) {
    if (values.length === 0) continue;
    const facet = allowed.find((item) => item.key === key);
    if (!facet) {
      errors[`facets.${key}`] = 'Esta indicação não vale para o tipo.';
      continue;
    }
    if (values.some((value) => !facet.values.some((v) => v.key === value))) {
      errors[`facets.${key}`] = 'Escolha valores da lista.';
      continue;
    }
    if (!facet.multi && values.length > 1) {
      errors[`facets.${key}`] = 'Escolha só um valor.';
      continue;
    }
    if (
      facet.exclusive &&
      values.includes(facet.exclusive) &&
      values.length > 1
    ) {
      const label = facet.values.find((v) => v.key === facet.exclusive)?.label;
      errors[`facets.${key}`] =
        `Escolha “${label}” ou valores específicos, não os dois.`;
      continue;
    }
    facets[facet.key as FacetKey] = facet.values
      .map((value) => value.key)
      .filter((value) => values.includes(value));
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, facets };
}

/** Drops facets a type does not use; type changes call it. */
export function keepFacetsFor(
  type: ProductType,
  facets: FacetSelection,
): FacetSelection {
  const allowed = facetsFor(type).map((facet) => facet.key);
  return Object.fromEntries(
    Object.entries(facets).filter(([key]) => allowed.includes(key)),
  );
}
