import type { FacetSelection } from './facets';
import { usedByKitsMessage } from './kits';
import { isSizeOption } from './options';
import {
  hasComponents,
  hasFit,
  hasLabel,
  type ProductStatus,
  type ProductType,
} from './types';

/** What the checklist reads from a saved product. */
export type ChecklistFacts = {
  productType: ProductType;
  curatorNote: string;
  facets: FacetSelection;
  label: { classification: string | null; composition: string } | null;
  optionNames: readonly string[];
  variants: readonly {
    isActive: boolean;
    sku: string | null;
    priceCents: number | null;
    netContent: number | null;
    dogWeightMinKg: number | null;
    dogWeightMaxKg: number | null;
    shippingWeightG: number | null;
    boxLengthMm: number | null;
    boxWidthMm: number | null;
    boxHeightMm: number | null;
    hasFit: boolean;
  }[];
  /** Empty for every type but the kit. */
  components: readonly { quantity: number; available: boolean }[];
  images: readonly { altText: string }[];
  personalizationCount: number;
  madeToOrder: boolean;
  leadTimeDays: number | null;
};

export type ChecklistItem = {
  key: string;
  label: string;
  /** The field or section on the edit page that resolves it. */
  href: string;
};

/** Facets each type must fill before it goes live. */
const REQUIRED_FACETS: Record<ProductType, readonly string[]> = {
  alimento: ['porte', 'fase_vida', 'tipo_alimento'],
  'bem-estar': [],
  vestivel: ['porte', 'uso'],
  brinquedo: ['porte', 'uso', 'mastigacao'],
  adestramento: ['uso'],
  acessorio: ['uso'],
  higiene: ['uso'],
  // The components carry them.
  kit: [],
  outro: ['uso'],
};

const FACET_LABELS: Record<string, string> = {
  porte: 'Porte',
  fase_vida: 'Fase de vida',
  uso: 'Uso',
  mastigacao: 'Intensidade de mastigação',
  tipo_alimento: 'Tipo de alimento',
};

/** Anchors on the edit page. */
export const SECTION_ANCHORS = {
  components: 'product-components',
  variants: 'product-variants',
  images: 'product-photos',
  order: 'product-order',
} as const;

const anchor = (id: string) => `#${id}`;

/**
 * What is missing before a product can go live, in the order of the edit
 * page. An empty list means it can be activated, or stay active.
 */
export function publicationChecklist(facts: ChecklistFacts): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  const add = (key: string, label: string, href: string) =>
    items.push({ key, label, href });

  for (const key of REQUIRED_FACETS[facts.productType]) {
    if ((facts.facets[key as keyof FacetSelection] ?? []).length === 0) {
      add(
        `facets.${key}`,
        `Indicação para o cão: ${FACET_LABELS[key]}`,
        anchor(`product-facets-${key}`),
      );
    }
  }

  if (!facts.curatorNote.trim()) {
    add('curatorNote', 'Por que escolhemos', anchor('product-curatorNote'));
  }

  if (hasLabel(facts.productType)) {
    if (!facts.label?.classification) {
      add(
        'label.classification',
        'Rótulo: classificação',
        anchor('product-label-classification'),
      );
    }
    if (!facts.label?.composition.trim()) {
      add(
        'label.composition',
        'Rótulo: composição',
        anchor('product-label-composition'),
      );
    }
  }

  const isKit = hasComponents(facts.productType);
  if (isKit) {
    const components = anchor(SECTION_ANCHORS.components);
    const units = facts.components.reduce(
      (total, component) => total + component.quantity,
      0,
    );
    if (units < 2) {
      add('components', 'Pelo menos duas unidades nos componentes', components);
    }
    if (facts.components.some((component) => !component.available)) {
      add(
        'componentsActive',
        'Todos os componentes ativos na loja',
        components,
      );
    }
  }

  const active = facts.variants.filter((variant) => variant.isActive);
  const sellable = active.some(
    (variant) =>
      Boolean(variant.sku) &&
      variant.priceCents !== null &&
      variant.shippingWeightG !== null &&
      variant.boxLengthMm !== null &&
      variant.boxWidthMm !== null &&
      variant.boxHeightMm !== null,
  );
  const variants = anchor(SECTION_ANCHORS.variants);
  if (!sellable) {
    add(
      'variants',
      'Uma variante ativa com SKU, preço, peso e caixa de envio',
      variants,
    );
  }
  if (isKit && facts.variants.length > 1) {
    add('kitVariant', 'Só uma variante no kit', variants);
  }
  if (
    hasLabel(facts.productType) &&
    active.some((variant) => variant.netContent === null)
  ) {
    add(
      'netContent',
      'Conteúdo líquido em todas as variantes ativas',
      variants,
    );
  }
  if (
    facts.optionNames.some(isSizeOption) &&
    active.some(
      (variant) =>
        variant.dogWeightMinKg === null && variant.dogWeightMaxKg === null,
    )
  ) {
    add('dogWeight', 'Peso do cão em todas as variantes ativas', variants);
  }
  if (hasFit(facts.productType) && active.some((variant) => !variant.hasFit)) {
    add('fit', 'Medidas do corpo em todas as variantes ativas', variants);
  }

  if (!facts.images.some((image) => image.altText.trim())) {
    add(
      'images',
      'Uma imagem com texto alternativo',
      anchor(SECTION_ANCHORS.images),
    );
  }

  if (
    facts.personalizationCount > 0 &&
    (!facts.madeToOrder || facts.leadTimeDays === null)
  ) {
    add(
      'madeToOrder',
      'Feito sob encomenda, com prazo de produção',
      anchor(SECTION_ANCHORS.order),
    );
  }

  return items;
}

export type StatusAction = 'activate' | 'archive' | 'restore' | 'delete';

const STATE_CHANGED =
  'O estado do produto mudou. Recarregue a página para ver o atual.';

/**
 * Checks a status change against the stored state and the checklist.
 * `to` is null when the draft is deleted. A product that was never active
 * goes between draft and archived, and is archived only while it is in
 * use, because then it cannot be deleted.
 */
export function statusChange(input: {
  action: StatusAction;
  status: string;
  activatedAt: string | null;
  pending: readonly ChecklistItem[];
  /** Names of the active kits that use one of its variants. */
  activeKits: readonly string[];
  /** Whether stock or purchases point at one of its variants. */
  inUse: boolean;
}): { ok: true; to: ProductStatus | null } | { ok: false; message: string } {
  const neverActiveDraft = input.status === 'draft' && !input.activatedAt;
  if (input.action === 'activate' || input.action === 'restore') {
    const from = input.action === 'activate' ? 'draft' : 'archived';
    if (input.status !== from) return { ok: false, message: STATE_CHANGED };
    if (input.action === 'restore' && !input.activatedAt) {
      return { ok: true, to: 'draft' };
    }
    if (input.pending.length > 0) {
      return {
        ok: false,
        message: `Resolva as pendências para publicar: ${labels(input.pending)}.`,
      };
    }
    return { ok: true, to: 'active' };
  }
  if (input.action === 'archive') {
    if (neverActiveDraft) {
      return input.inUse
        ? { ok: true, to: 'archived' }
        : {
            ok: false,
            message:
              'Este rascunho não tem movimentos de estoque nem compras. Exclua-o em vez de arquivar.',
          };
    }
    if (input.status !== 'active') return { ok: false, message: STATE_CHANGED };
    if (input.activeKits.length > 0) {
      return {
        ok: false,
        message: usedByKitsMessage('product', input.activeKits),
      };
    }
    return { ok: true, to: 'archived' };
  }
  if (!neverActiveDraft) {
    return {
      ok: false,
      message: 'Só um rascunho que nunca foi ativado pode ser excluído.',
    };
  }
  if (input.inUse) {
    return {
      ok: false,
      message:
        'Este produto tem movimentos de estoque ou compras e não pode ser excluído. Arquive o rascunho.',
    };
  }
  return { ok: true, to: null };
}

/** The status buttons a product offers, in display order. */
export function statusActions(
  status: string,
  activatedAt: string | null,
  inUse: boolean,
): StatusAction[] {
  if (status === 'active') return ['archive'];
  if (status === 'archived') return ['restore'];
  if (activatedAt) return ['activate'];
  return ['activate', inUse ? 'archive' : 'delete'];
}

function labels(items: readonly ChecklistItem[]): string {
  return items.map((item) => item.label).join('; ');
}

/** Why a change to an active product was refused. */
export function incompleteMessage(items: readonly ChecklistItem[]): string {
  return `Um produto ativo precisa continuar completo. Falta: ${labels(items)}. Corrija ou arquive o produto antes.`;
}
