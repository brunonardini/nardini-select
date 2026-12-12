export const PRODUCT_TYPES = [
  { key: 'alimento', label: 'Alimento' },
  { key: 'bem-estar', label: 'Bem-estar' },
  { key: 'vestivel', label: 'Vestível' },
  { key: 'brinquedo', label: 'Brinquedo' },
  { key: 'adestramento', label: 'Adestramento' },
  { key: 'acessorio', label: 'Acessório' },
  { key: 'higiene', label: 'Higiene' },
  { key: 'kit', label: 'Kit' },
  { key: 'outro', label: 'Outro' },
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number]['key'];

const PRODUCT_TYPE_KEYS = PRODUCT_TYPES.map((type) => type.key) as [
  ProductType,
  ...ProductType[],
];

/** Shown under the type field: regulated veterinary products have no type. */
export const TYPE_HINT =
  'Alimento inclui petiscos e mastigáveis; bem-estar, suplementos e florais; vestível, coleiras, peitorais, guias e roupas; acessório, camas e comedouros; kit, um conjunto de outros produtos com preço próprio. Medicamentos, antiparasitários, vermífugos e dietas terapêuticas não são vendidos.';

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

/** A kit is made of variants of other products. */
export function hasComponents(type: ProductType): boolean {
  return type === 'kit';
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
