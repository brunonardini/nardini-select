import {
  BALANCE_MAX_TEXT,
  type LedgerLine,
  type LedgerRefusal,
} from '@/lib/inventory/logic/plan';
import { unitsText } from '@/lib/inventory/logic/reasons';

import { itemCountText } from './totals';

/** One entry per item. Each item comes with the id of its movement. */
export function receiptLines(
  purchaseId: string,
  items: readonly {
    movementId: string;
    variantId: string;
    quantity: number;
  }[],
): LedgerLine[] {
  return items.map((item) => ({
    id: item.movementId,
    variantId: item.variantId,
    quantity: item.quantity,
    reason: 'compra',
    note: null,
    reversedMovementId: null,
    purchaseId,
  }));
}

/** One reversal per entry, pointing to the entry and to the purchase. */
export function cancellationLines(
  purchaseId: string,
  entries: readonly {
    movementId: string;
    entryId: string;
    variantId: string;
    quantity: number;
  }[],
): LedgerLine[] {
  return entries.map((entry) => ({
    id: entry.movementId,
    variantId: entry.variantId,
    quantity: -entry.quantity,
    reason: 'estorno',
    note: null,
    reversedMovementId: entry.entryId,
    purchaseId,
  }));
}

function named(
  variants: readonly { variantId: string; balance: number }[],
  titles: ReadonlyMap<string, string>,
): string {
  return variants
    .map(
      ({ variantId, balance }) =>
        `${titles.get(variantId) ?? 'Produto'} (${balance === 0 ? 'sem estoque' : `${unitsText(balance)} em estoque`})`,
    )
    .join('; ');
}

/** Why the ledger refused a receipt. */
export function receiptMessage(
  refusal: LedgerRefusal,
  titles: ReadonlyMap<string, string>,
): string {
  return refusal.kind === 'above_max'
    ? `O saldo passaria de ${BALANCE_MAX_TEXT}: ${named(refusal.variants, titles)}.`
    : 'Não foi possível receber a compra. Recarregue a página.';
}

/** Why the ledger refused a cancellation, naming every variant at fault. */
export function cancellationMessage(
  refusal: LedgerRefusal,
  titles: ReadonlyMap<string, string>,
): string {
  return refusal.kind === 'below_zero'
    ? `O cancelamento deixaria o saldo negativo: ${named(refusal.variants, titles)}.`
    : 'Não foi possível cancelar a compra. Recarregue a página.';
}

export function receiveWarning(units: number, items: number): string {
  return `Dá entrada de ${unitsText(units)} (${itemCountText(items)}) no estoque. Depois de recebida, a compra não pode ser editada.`;
}

export function cancelWarning(units: number, items: number): string {
  return `Tira do estoque ${unitsText(units)} (${itemCountText(items)}) que entraram com esta compra. O cancelamento não pode ser desfeito; para corrigir, duplique a compra.`;
}
