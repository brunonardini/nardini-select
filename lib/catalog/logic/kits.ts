import { z } from 'zod';

import { parseDecimal } from './numbers';

/** Different variants a kit can hold. */
export const KIT_COMPONENT_LIMIT = 20;
const QUANTITY_MAX = 100;

/** Structure only. Messages for staff come from `checkKitComponent`. */
export const kitComponentSchema = z.object({
  productId: z.uuid(),
  version: z.number().int().min(1),
  /** Empty until staff pick one in the dialog. */
  variantId: z.union([z.uuid(), z.literal('')]),
  quantity: z.string().max(20),
  isNew: z.boolean(),
});

export type KitComponentInput = z.infer<typeof kitComponentSchema>;

/** A component can be sold while its variant and its product are active. */
export function componentAvailable(component: {
  variantActive: boolean;
  productStatus: string;
}): boolean {
  return component.variantActive && component.productStatus === 'active';
}

/** “Bola · Tamanho: M”, or only the product name without options. */
export function componentTitle(
  productName: string,
  options: readonly { name: string; value: string }[],
): string {
  return [
    productName,
    ...options.map((option) => `${option.name}: ${option.value}`),
  ].join(' · ');
}

export function unitCountText(quantity: number): string {
  return quantity === 1 ? '1 unidade' : `${quantity} unidades`;
}

/** Checks one component save against the kit as stored. */
export function checkKitComponent(
  input: { variantId: string; quantity: string; isNew: boolean },
  context: {
    productType: string;
    /** Variants already in the kit. */
    components: readonly string[];
    /** The chosen variant, or null when it does not exist. */
    variant: {
      productType: string;
      productStatus: string;
      variantActive: boolean;
    } | null;
  },
):
  | { ok: true; quantity: number }
  | { ok: false; errors: Record<string, string> } {
  if (context.productType !== 'kit') {
    return {
      ok: false,
      errors: { form: 'Só um produto do tipo Kit tem componentes.' },
    };
  }
  const errors: Record<string, string> = {};
  const inKit = context.components.includes(input.variantId);
  if (!input.isNew) {
    if (!inKit) {
      errors.form = 'Componente não encontrado. Recarregue a página.';
    }
  } else if (!context.variant) {
    errors.variantId = 'Escolha um produto da lista.';
  } else if (context.variant.productType === 'kit') {
    errors.variantId = 'Um kit não entra em outro kit.';
  } else if (!componentAvailable(context.variant)) {
    errors.variantId = 'Escolha uma variante ativa de um produto ativo.';
  } else if (inKit) {
    errors.variantId = 'Este componente já está no kit. Edite a quantidade.';
  } else if (context.components.length >= KIT_COMPONENT_LIMIT) {
    errors.form = `Um kit tem no máximo ${KIT_COMPONENT_LIMIT} componentes.`;
  }

  const quantity = parseDecimal(input.quantity, 0);
  if (quantity == null || quantity < 1 || quantity > QUANTITY_MAX) {
    errors.quantity = `Informe de 1 a ${QUANTITY_MAX} unidades.`;
    return { ok: false, errors };
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, quantity };
}

/** Why a variant or product used by active kits cannot leave the shop. */
export function usedByKitsMessage(
  subject: 'variant' | 'product',
  kits: readonly string[],
): string {
  const what = subject === 'variant' ? 'Esta variante' : 'Este produto';
  const names = kits.map((name) => `“${name}”`).join(', ');
  return kits.length === 1
    ? `${what} faz parte do kit ativo ${names}. Altere ou arquive o kit antes.`
    : `${what} faz parte dos kits ativos ${names}. Altere ou arquive os kits antes.`;
}
