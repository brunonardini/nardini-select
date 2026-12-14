import {
  isManualReason,
  movementKind,
  unitsText,
  type MovementReason,
} from './reasons';

const BALANCE_MAX = 1_000_000;
export const BALANCE_MAX_TEXT = '1.000.000 de unidades';

/** One movement to write. A reversal points at the movement it cancels. */
export type LedgerLine = {
  id: string;
  variantId: string;
  /** Positive for an entry, negative for an exit. */
  quantity: number;
  reason: MovementReason;
  note: string | null;
  reversedMovementId: string | null;
  /** The purchase that was received or cancelled. */
  purchaseId: string | null;
};

export type StoredMovement = {
  id: string;
  variantId: string;
  quantity: number;
  reason: string;
  authorId: string | null;
};

type OutOfRange = { variantId: string; balance: number }[];

export type LedgerRefusal =
  | { kind: 'variant' }
  | { kind: 'conflict' }
  | { kind: 'already_reversed' }
  | { kind: 'below_zero'; variants: OutOfRange }
  | { kind: 'above_max'; variants: OutOfRange };

export type LedgerPlan =
  | {
      kind: 'record';
      movements: (LedgerLine & { balanceAfter: number })[];
      balances: { variantId: string; quantity: number }[];
    }
  /** The same movements are already stored: nothing to write. */
  | { kind: 'repeat' }
  | { kind: 'refused'; refusal: LedgerRefusal };

function refused(refusal: LedgerRefusal): LedgerPlan {
  return { kind: 'refused', refusal };
}

/** Kits have no balance: their components do. */
export function isStockable(productType: string): boolean {
  return productType !== 'kit';
}

/**
 * Decides what a set of movements writes, from what is stored while the
 * balances are locked. All of it is recorded, or none.
 */
export function planMovements(input: {
  lines: readonly LedgerLine[];
  authorId: string;
  variants: readonly { id: string; productType: string }[];
  balances: ReadonlyMap<string, number>;
  /** Movements that already use one of the ids in `lines`. */
  stored: readonly StoredMovement[];
  /** Movements in `lines[].reversedMovementId` that have a reversal. */
  reversedIds: ReadonlySet<string>;
}): LedgerPlan {
  const { lines, authorId, stored } = input;
  if (new Set(lines.map((line) => line.id)).size < lines.length) {
    return refused({ kind: 'conflict' });
  }
  if (stored.length > 0) {
    const repeated = lines.every((line) =>
      stored.some(
        (movement) =>
          movement.id === line.id &&
          movement.authorId === authorId &&
          movement.variantId === line.variantId &&
          movement.quantity === line.quantity &&
          movement.reason === line.reason,
      ),
    );
    return repeated ? { kind: 'repeat' } : refused({ kind: 'conflict' });
  }

  const stockable = new Set(
    input.variants
      .filter((variant) => isStockable(variant.productType))
      .map((variant) => variant.id),
  );
  if (lines.some((line) => !stockable.has(line.variantId))) {
    return refused({ kind: 'variant' });
  }

  const reversed = new Set(input.reversedIds);
  for (const { reversedMovementId } of lines) {
    if (!reversedMovementId) continue;
    if (reversed.has(reversedMovementId)) {
      return refused({ kind: 'already_reversed' });
    }
    reversed.add(reversedMovementId);
  }

  const before = (variantId: string) => input.balances.get(variantId) ?? 0;
  const running = new Map<string, number>();
  const below = new Set<string>();
  const above = new Set<string>();
  const movements = lines.map((line) => {
    const balanceAfter =
      (running.get(line.variantId) ?? before(line.variantId)) + line.quantity;
    running.set(line.variantId, balanceAfter);
    if (balanceAfter < 0) below.add(line.variantId);
    if (balanceAfter > BALANCE_MAX) above.add(line.variantId);
    return { ...line, balanceAfter };
  });
  const describe = (ids: ReadonlySet<string>) =>
    [...ids].map((variantId) => ({ variantId, balance: before(variantId) }));
  if (below.size > 0) {
    return refused({ kind: 'below_zero', variants: describe(below) });
  }
  if (above.size > 0) {
    return refused({ kind: 'above_max', variants: describe(above) });
  }
  return {
    kind: 'record',
    movements,
    balances: [...running].map(([variantId, quantity]) => ({
      variantId,
      quantity,
    })),
  };
}

/** The line that cancels a stored movement, or why it cannot be one. */
export function planReversal(
  id: string,
  target: StoredMovement | null,
): { ok: true; line: LedgerLine } | { ok: false; message: string } {
  if (!target) {
    return {
      ok: false,
      message: 'Movimento não encontrado. Recarregue a página.',
    };
  }
  if (!isManualReason(target.reason, movementKind(target.quantity))) {
    return {
      ok: false,
      message: 'Só um movimento lançado à mão pode ser estornado.',
    };
  }
  return {
    ok: true,
    line: {
      id,
      variantId: target.variantId,
      quantity: -target.quantity,
      reason: 'estorno',
      note: null,
      reversedMovementId: target.id,
      purchaseId: null,
    },
  };
}

function inStock(balance: number): string {
  return balance === 0
    ? 'Não há unidades em estoque.'
    : `Há ${unitsText(balance)} em estoque.`;
}

/** Field errors for one manual movement the ledger refused. */
export function movementErrors(refusal: LedgerRefusal): Record<string, string> {
  switch (refusal.kind) {
    case 'variant':
      return { variantId: 'Escolha um produto da lista.' };
    case 'below_zero': {
      const balance = refusal.variants[0]!.balance;
      return {
        quantity:
          balance === 0
            ? `${inStock(balance)} Registre a entrada que falta.`
            : `${inStock(balance)} Registre a entrada que falta ou reduza a quantidade.`,
      };
    }
    case 'above_max':
      return {
        quantity: `O saldo passaria de ${BALANCE_MAX_TEXT}. Confira a quantidade.`,
      };
    default:
      return {
        form: 'Não foi possível registrar. Feche e tente novamente.',
      };
  }
}

/** Why a reversal was refused. */
export function reversalMessage(refusal: LedgerRefusal): string {
  switch (refusal.kind) {
    case 'already_reversed':
      return 'Este movimento já foi estornado.';
    case 'below_zero':
      return `${inStock(refusal.variants[0]!.balance)} O estorno deixaria o saldo negativo.`;
    case 'above_max':
      return `O saldo passaria de ${BALANCE_MAX_TEXT}.`;
    default:
      return 'Não foi possível estornar. Recarregue a página.';
  }
}
