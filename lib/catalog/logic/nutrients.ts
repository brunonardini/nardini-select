type NutrientDefinition = {
  key: string;
  label: string;
  group: 'garantia' | 'enriquecimento';
  bound: 'min' | 'max';
  unit: 'g/kg' | 'mg/kg' | 'UI/kg';
};

/**
 * Nutrients staff copy from the label. Each key fixes the label, group,
 * bound and unit, so staff type only the number.
 */
export const NUTRIENTS = [
  {
    key: 'umidade',
    label: 'Umidade',
    group: 'garantia',
    bound: 'max',
    unit: 'g/kg',
  },
  {
    key: 'proteina_bruta',
    label: 'Proteína bruta',
    group: 'garantia',
    bound: 'min',
    unit: 'g/kg',
  },
  {
    key: 'extrato_etereo',
    label: 'Extrato etéreo',
    group: 'garantia',
    bound: 'min',
    unit: 'g/kg',
  },
  {
    key: 'materia_fibrosa',
    label: 'Matéria fibrosa',
    group: 'garantia',
    bound: 'max',
    unit: 'g/kg',
  },
  {
    key: 'materia_mineral',
    label: 'Matéria mineral',
    group: 'garantia',
    bound: 'max',
    unit: 'g/kg',
  },
  {
    key: 'calcio_min',
    label: 'Cálcio',
    group: 'garantia',
    bound: 'min',
    unit: 'g/kg',
  },
  {
    key: 'calcio_max',
    label: 'Cálcio',
    group: 'garantia',
    bound: 'max',
    unit: 'g/kg',
  },
  {
    key: 'fosforo',
    label: 'Fósforo',
    group: 'garantia',
    bound: 'min',
    unit: 'g/kg',
  },
  {
    key: 'omega_3',
    label: 'Ômega 3',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'mg/kg',
  },
  {
    key: 'omega_6',
    label: 'Ômega 6',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'mg/kg',
  },
  {
    key: 'zinco',
    label: 'Zinco',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'mg/kg',
  },
  {
    key: 'condroitina',
    label: 'Condroitina',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'mg/kg',
  },
  {
    key: 'glucosamina',
    label: 'Glucosamina',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'mg/kg',
  },
  {
    key: 'vitamina_a',
    label: 'Vitamina A',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'UI/kg',
  },
  {
    key: 'vitamina_d3',
    label: 'Vitamina D3',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'UI/kg',
  },
  {
    key: 'vitamina_e',
    label: 'Vitamina E',
    group: 'enriquecimento',
    bound: 'min',
    unit: 'UI/kg',
  },
] as const satisfies readonly NutrientDefinition[];

export type NutrientKey = (typeof NUTRIENTS)[number]['key'];

export const NUTRIENT_KEYS = NUTRIENTS.map((item) => item.key) as [
  NutrientKey,
  ...NutrientKey[],
];

/** “Proteína bruta (mín.), g/kg”: the field label staff see. */
export function nutrientFieldLabel(nutrient: NutrientDefinition): string {
  const bound = nutrient.bound === 'min' ? 'mín.' : 'máx.';
  return `${nutrient.label} (${bound}), ${nutrient.unit}`;
}
