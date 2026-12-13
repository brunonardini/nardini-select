import { z } from 'zod';

import { formatPrice, parseDecimal } from '@/lib/catalog/logic/numbers';
import { tidy } from '@/lib/catalog/logic/text';
import { parseDay } from '@/lib/dates/logic/sao-paulo';
import {
  variantChoices,
  type StockVariant,
} from '@/lib/inventory/logic/balances-query';
import { isStockable } from '@/lib/inventory/logic/plan';

import { purchaseTotals, type PurchaseAmounts } from './totals';

export const ITEMS_MAX = 100;
const QUANTITY_MAX = 9_999;
/** R$ 100.000,00, for a unit cost and for freight. */
const COST_MAX = 10_000_000;
/** The largest item total, which is also the largest discount. */
export const DISCOUNT_MAX = ITEMS_MAX * QUANTITY_MAX * COST_MAX;
export const DOCUMENT_MAX = 60;
const NOTE_MAX = 300;

/** Empty until staff choose a record in the form. */
const choice = z.union([z.uuid().toLowerCase(), z.literal('')]);
const cents = z.number().int().nullable();

/** Structure only. Messages for staff come from `checkPurchase`. */
export const purchaseInputSchema = z.object({
  /** The saved draft and the version the form loaded; null for a new one. */
  saved: z
    .object({ id: z.uuid().toLowerCase(), version: z.number().int().min(1) })
    .nullable(),
  supplierId: choice,
  purchasedOn: z.string().max(20),
  documentNumber: z.string().max(400),
  note: z.string().max(2_000),
  freightCents: cents,
  discountCents: cents,
  items: z
    .array(
      z.object({
        variantId: choice,
        quantity: z.string().max(20),
        unitCostCents: cents,
      }),
    )
    .max(ITEMS_MAX * 2),
});

export type PurchaseInput = z.infer<typeof purchaseInputSchema>;
type ItemInput = PurchaseInput['items'][number];

export type PurchaseValues = Omit<PurchaseAmounts, 'items'> & {
  supplierId: string;
  purchasedOn: string;
  documentNumber: string | null;
  note: string | null;
  items: { variantId: string; quantity: number; unitCostCents: number }[];
};

function inRange(value: number | null, max: number): value is number {
  return value !== null && value >= 0 && value <= max;
}

function parseQuantity(raw: string): number | null {
  const quantity = parseDecimal(raw, 0);
  return quantity != null && quantity >= 1 && quantity <= QUANTITY_MAX
    ? quantity
    : null;
}

/** Whether a variant can be added to a purchase now. */
function isPurchasable(variant: StockVariant): boolean {
  return (
    isStockable(variant.productType) &&
    variant.isActive &&
    variant.productStatus !== 'archived'
  );
}

/**
 * Variants an item can take: those on sale or in draft, and the ones the
 * purchase already has, whatever happened to them since.
 */
export function purchaseChoices(
  variants: readonly StockVariant[],
  savedVariantIds: readonly string[],
): { value: string; label: string }[] {
  return variantChoices(
    variants.filter(
      (variant) =>
        isPurchasable(variant) || savedVariantIds.includes(variant.id),
    ),
  );
}

/** What the form sends becomes a purchase to store, or field errors. */
export function checkPurchase(
  input: PurchaseInput,
  context: {
    /** Today in America/Sao_Paulo. */
    today: string;
    supplierExists: boolean;
    /** Facts about the variants in `input.items`. */
    variants: readonly StockVariant[];
    /** Variants the stored draft already has. */
    savedVariantIds: readonly string[];
  },
):
  | { ok: true; values: PurchaseValues }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!context.supplierExists) {
    errors.supplierId = 'Escolha um fornecedor da lista.';
  }

  const purchasedOn = parseDay(input.purchasedOn);
  if (!purchasedOn) errors.purchasedOn = 'Informe a data da compra.';
  else if (purchasedOn > context.today) {
    errors.purchasedOn = 'A data da compra não pode ser no futuro.';
  }

  const documentNumber = tidy(input.documentNumber);
  if (documentNumber.length > DOCUMENT_MAX) {
    errors.documentNumber = `O número tem no máximo ${DOCUMENT_MAX} caracteres.`;
  }
  const note = input.note.trim();
  if (note.length > NOTE_MAX) {
    errors.note = `A observação tem no máximo ${NOTE_MAX} caracteres.`;
  }

  const allowed = new Set(
    context.variants
      .filter(
        (variant) =>
          isPurchasable(variant) ||
          context.savedVariantIds.includes(variant.id),
      )
      .map((variant) => variant.id),
  );
  if (input.items.length === 0) {
    errors.items = 'Adicione pelo menos um item.';
  } else if (input.items.length > ITEMS_MAX) {
    errors.items = `Uma compra tem no máximo ${ITEMS_MAX} itens.`;
  }
  const seen = new Set<string>();
  const items: PurchaseValues['items'] = [];
  input.items.forEach((item, index) => {
    const key = `items.${index}`;
    if (!allowed.has(item.variantId)) {
      errors[`${key}.variantId`] = 'Escolha um produto da lista.';
    } else if (seen.has(item.variantId)) {
      errors[`${key}.variantId`] =
        'Este produto já está em outro item. Some as quantidades.';
    }
    seen.add(item.variantId);
    const quantity = parseQuantity(item.quantity);
    if (quantity === null) {
      errors[`${key}.quantity`] = 'Informe um número inteiro de 1 a 9.999.';
    }
    if (!inRange(item.unitCostCents, COST_MAX)) {
      errors[`${key}.unitCost`] =
        `Informe um custo de ${formatPrice(0)} a ${formatPrice(COST_MAX)}.`;
    }
    items.push({
      variantId: item.variantId,
      quantity: quantity ?? 0,
      unitCostCents: item.unitCostCents ?? 0,
    });
  });

  const freightCents = input.freightCents ?? 0;
  if (!inRange(freightCents, COST_MAX)) {
    errors.freight = `Informe um valor de ${formatPrice(0)} a ${formatPrice(COST_MAX)}.`;
  }
  const discountCents = input.discountCents ?? 0;
  const { itemsCents } = purchaseTotals({
    items,
    freightCents,
    discountCents,
  });
  if (discountCents < 0) errors.discount = 'Informe um valor positivo.';
  else if (discountCents > itemsCents) {
    errors.discount = `O desconto é no máximo o total dos itens: ${formatPrice(itemsCents)}.`;
  }

  if (!purchasedOn || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    values: {
      supplierId: input.supplierId,
      purchasedOn,
      documentNumber: documentNumber || null,
      note: note || null,
      freightCents,
      discountCents,
      items,
    },
  };
}

/** The total while staff type: an item counts once it is complete. */
export function draftTotals(input: {
  items: readonly Pick<ItemInput, 'quantity' | 'unitCostCents'>[];
  freightCents: number | null;
  discountCents: number | null;
}): ReturnType<typeof purchaseTotals> {
  return purchaseTotals({
    items: input.items.map((item) => ({
      quantity: parseQuantity(item.quantity) ?? 0,
      unitCostCents: item.unitCostCents ?? 0,
    })),
    freightCents: input.freightCents ?? 0,
    discountCents: input.discountCents ?? 0,
  });
}

/**
 * A corrected draft starts from the same supplier, items and amounts. The
 * document number and the note belong to the original.
 */
export function duplicatePurchase(
  source: PurchaseValues,
  today: string,
): PurchaseValues {
  return { ...source, purchasedOn: today, documentNumber: null, note: null };
}
