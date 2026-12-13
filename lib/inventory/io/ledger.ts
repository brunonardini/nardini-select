import 'server-only';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import { RollbackError } from '@/lib/auth/io/guard';
import { lockVariants } from '@/lib/catalog/public';
import {
  planMovements,
  type LedgerLine,
  type LedgerRefusal,
} from '@/lib/inventory/logic/plan';

/** The entries a purchase made when it was received. */
export async function purchaseEntries(
  trx: Transaction<DB>,
  purchaseId: string,
): Promise<{ id: string; variantId: string; quantity: number }[]> {
  return trx
    .selectFrom('stock_movements')
    .select(['id', 'variant_id as variantId', 'quantity'])
    .where('purchase_id', '=', purchaseId)
    .where('reversed_movement_id', 'is', null)
    .orderBy('id')
    .execute();
}

/**
 * The only writer of stock movements and balances. Products are locked
 * before balances, each in id order, so two calls never wait on each
 * other. A refusal rolls the whole transaction back and answers it with
 * `refuse(refusal)`. Returns `recorded: false` when the same movements
 * were already stored by an earlier submit.
 */
export async function recordMovements(
  trx: Transaction<DB>,
  input: {
    authorId: string;
    lines: readonly LedgerLine[];
    refuse: (refusal: LedgerRefusal) => unknown;
  },
): Promise<{ recorded: boolean }> {
  const { authorId, lines, refuse } = input;
  const variants = await lockVariants(
    trx,
    lines.map((line) => line.variantId),
  );
  // Only variants that exist get a row; the plan refuses the others.
  const variantIds = variants.map((variant) => variant.id).sort();
  if (variantIds.length > 0) {
    await trx
      .insertInto('stock_balances')
      .values(variantIds.map((id) => ({ variant_id: id })))
      .onConflict((conflict) => conflict.column('variant_id').doNothing())
      .execute();
  }
  const balances = variantIds.length
    ? await trx
        .selectFrom('stock_balances')
        .select(['variant_id', 'quantity'])
        .where('variant_id', 'in', variantIds)
        .orderBy('variant_id')
        .forUpdate()
        .execute()
    : [];

  const reversals = lines.flatMap((line) => line.reversedMovementId ?? []);
  const stored = await trx
    .selectFrom('stock_movements')
    .select([
      'id',
      'variant_id',
      'quantity',
      'reason',
      'author_id',
      'reversed_movement_id',
    ])
    .where((eb) =>
      eb.or([
        eb(
          'id',
          'in',
          lines.map((line) => line.id),
        ),
        ...(reversals.length > 0
          ? [eb('reversed_movement_id', 'in', reversals)]
          : []),
      ]),
    )
    .execute();
  const ids = new Set(lines.map((line) => line.id));
  const plan = planMovements({
    lines,
    authorId,
    variants,
    balances: new Map(balances.map((row) => [row.variant_id, row.quantity])),
    stored: stored
      .filter((row) => ids.has(row.id))
      .map((row) => ({
        id: row.id,
        variantId: row.variant_id,
        quantity: row.quantity,
        reason: row.reason,
        authorId: row.author_id,
      })),
    reversedIds: new Set(
      stored.flatMap((row) => row.reversed_movement_id ?? []),
    ),
  });
  if (plan.kind === 'refused') throw new RollbackError(refuse(plan.refusal));
  if (plan.kind === 'repeat') return { recorded: false };

  // Read after the locks, so a variant's movements are dated in the order
  // they changed its balance.
  const now = new Date().toISOString();
  await trx
    .insertInto('stock_movements')
    .values(
      plan.movements.map((movement) => ({
        id: movement.id,
        variant_id: movement.variantId,
        quantity: movement.quantity,
        balance_after: movement.balanceAfter,
        reason: movement.reason,
        note: movement.note,
        reversed_movement_id: movement.reversedMovementId,
        purchase_id: movement.purchaseId,
        author_id: authorId,
        created_at: now,
      })),
    )
    .execute();
  for (const balance of plan.balances) {
    await trx
      .updateTable('stock_balances')
      .set({ quantity: balance.quantity, updated_at: now })
      .where('variant_id', '=', balance.variantId)
      .execute();
  }
  return { recorded: true };
}
