export type PurchaseStatus = 'draft' | 'received' | 'cancelled';

const LABELS: Record<PurchaseStatus, string> = {
  draft: 'Rascunho',
  received: 'Recebida',
  cancelled: 'Cancelada',
};

export function purchaseStatusLabel(status: PurchaseStatus): string {
  return LABELS[status];
}

/** What staff do to a saved purchase. Duplicating works in any state. */
type PurchaseAction = 'save' | 'delete' | 'receive' | 'cancel';

const FROM: Record<PurchaseAction, PurchaseStatus> = {
  save: 'draft',
  delete: 'draft',
  receive: 'draft',
  cancel: 'received',
};

export const MISSING_PURCHASE = 'Compra não encontrada. Recarregue a página.';

/** Why the action is refused on the stored purchase, or null. */
export function purchaseRefusal(
  action: PurchaseAction,
  stored: { status: string; version: number } | undefined,
  version: number,
): string | null {
  if (!stored) return MISSING_PURCHASE;
  if (stored.version !== version) {
    return 'Esta compra foi alterada por outra pessoa. Recarregue a página.';
  }
  if (stored.status !== FROM[action]) {
    return 'O estado da compra mudou. Recarregue a página para ver o atual.';
  }
  return null;
}
