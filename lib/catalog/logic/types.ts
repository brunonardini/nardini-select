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

/** The type drives the rest of the product, so only creation sets it. */
export const TYPE_FIXED = 'O tipo não muda depois do cadastro.';

/** What the less obvious types include, listed under the type field. */
export const TYPE_EXAMPLES: readonly { type: ProductType; text: string }[] = [
  { type: 'alimento', text: 'inclui petiscos e mastigáveis.' },
  { type: 'bem-estar', text: 'suplementos e florais.' },
  { type: 'vestivel', text: 'coleiras, peitorais, guias e roupas.' },
  { type: 'acessorio', text: 'camas e comedouros.' },
  { type: 'kit', text: 'um conjunto de outros produtos, com preço próprio.' },
];

/** Regulated veterinary products have no type. */
export const TYPE_NOT_SOLD =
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

/**
 * The hint under the read-only type of an existing product. Staff who
 * can edit a draft that was never active also read how to correct it.
 */
export function typeEditHint(product: {
  status: string;
  activatedAt: string | null;
  inUse: boolean;
  canEdit: boolean;
  canPublish: boolean;
}): string {
  if (
    !product.canEdit ||
    product.status !== 'draft' ||
    product.activatedAt !== null
  ) {
    return TYPE_FIXED;
  }
  if (product.canPublish) {
    return `${TYPE_FIXED} Se estiver errado, ${product.inUse ? 'arquive' : 'exclua'} o rascunho e cadastre de novo.`;
  }
  return `${TYPE_FIXED} Se estiver errado, cadastre de novo e peça a quem publica para ${product.inUse ? 'arquivar' : 'excluir'} este rascunho.`;
}
