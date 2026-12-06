export const PRODUCT_TYPES = [
  {
    key: 'alimento',
    label: 'Alimento',
    hint: 'Alimentação natural, petiscos e mastigáveis.',
  },
  {
    key: 'bem-estar',
    label: 'Bem-estar',
    hint: 'Suplementos e florais.',
  },
  {
    key: 'vestivel',
    label: 'Vestível',
    hint: 'Coleiras, peitorais, guias e roupas.',
  },
  { key: 'brinquedo', label: 'Brinquedo', hint: 'Brinquedos e mordedores.' },
  {
    key: 'adestramento',
    label: 'Adestramento',
    hint: 'Materiais de adestramento.',
  },
  {
    key: 'acessorio',
    label: 'Acessório',
    hint: 'Camas, comedouros, cerâmicas e peças personalizadas.',
  },
  { key: 'higiene', label: 'Higiene', hint: 'Higiene e cuidados.' },
  {
    key: 'outro',
    label: 'Outro',
    hint: 'Itens que não cabem nos outros tipos.',
  },
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number]['key'];

const PRODUCT_TYPE_KEYS = PRODUCT_TYPES.map((type) => type.key) as [
  ProductType,
  ...ProductType[],
];

/** Shown under the type field: regulated veterinary products have no type. */
export const TYPE_HINT =
  'Medicamentos, antiparasitários, vermífugos e dietas terapêuticas não são vendidos.';

export function isProductType(value: string): value is ProductType {
  return PRODUCT_TYPE_KEYS.includes(value as ProductType);
}

export function typeLabel(type: string): string {
  return PRODUCT_TYPES.find((item) => item.key === type)?.label ?? type;
}

/** Food and well-being carry label data, nutrients and dosage. */
export function hasLabel(type: ProductType): boolean {
  return type === 'alimento' || type === 'bem-estar';
}

/** Wearables carry body measurements on each variant. */
export function hasFit(type: ProductType): boolean {
  return type === 'vestivel';
}

const CLASSIFICATIONS = {
  alimento: [
    { value: 'completo', label: 'Alimento completo' },
    { value: 'complementar', label: 'Alimento complementar' },
    { value: 'petisco', label: 'Petisco' },
  ],
  'bem-estar': [
    { value: 'suplemento', label: 'Suplemento' },
    { value: 'floral', label: 'Floral' },
  ],
} as const;

export function classificationsFor(
  type: ProductType,
): readonly { value: string; label: string }[] {
  return type === 'alimento' || type === 'bem-estar'
    ? CLASSIFICATIONS[type]
    : [];
}

const STATUS_LABELS = {
  draft: 'Rascunho',
  active: 'Ativo',
  archived: 'Arquivado',
} as const;

export type ProductStatus = keyof typeof STATUS_LABELS;

export function statusLabel(status: string): string {
  return STATUS_LABELS[status as ProductStatus] ?? status;
}
