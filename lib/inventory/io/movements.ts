import 'server-only';

import { randomUUID } from 'node:crypto';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { listVariants } from '@/lib/catalog/public';
import { getDatabase } from '@/lib/db/io/client';
import {
  checkMovementInput,
  type MovementInput,
} from '@/lib/inventory/logic/movement-input';
import {
  MOVEMENT_PAGE_SIZE,
  type MovementQuery,
} from '@/lib/inventory/logic/movements-query';
import {
  movementErrors,
  planReversal,
  reversalMessage,
} from '@/lib/inventory/logic/plan';
import type { TimeCursor } from '@/lib/pagination/logic/cursor';
import { can } from '@/lib/permissions/logic/check';
import { displayNames } from '@/lib/users/public';

import { recordMovements } from './ledger';

export type InventoryResult =
  { ok: true } | { ok: false; errors: Record<string, string> };

/** Records one entry or exit made by hand. */
export async function recordMovement(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: MovementInput,
): Promise<InventoryResult> {
  const checked = checkMovementInput(input);
  if (!checked.ok) return checked;
  const { recorded } = await recordMovements(trx, {
    authorId: ctx.viewer.id,
    lines: [
      {
        id: input.id,
        variantId: input.variantId,
        quantity: checked.quantity,
        reason: checked.reason,
        note: checked.note,
        reversedMovementId: null,
        purchaseId: null,
      },
    ],
    refuse: (refusal): InventoryResult => ({
      ok: false,
      errors: movementErrors(refusal),
    }),
  });
  if (recorded) {
    await ctx.audit('inventory.movement_recorded', input.variantId, {
      movement_id: input.id,
      quantity: checked.quantity,
      reason: checked.reason,
    });
  }
  return { ok: true };
}

/** Cancels a manual movement with an opposite one. */
export async function reverseMovement(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string },
): Promise<InventoryResult> {
  // Movements never change, so this read needs no lock.
  const target = await trx
    .selectFrom('stock_movements')
    .select(['id', 'variant_id', 'quantity', 'reason', 'author_id'])
    .where('id', '=', input.id)
    .executeTakeFirst();
  const plan = planReversal(
    randomUUID(),
    target
      ? {
          id: target.id,
          variantId: target.variant_id,
          quantity: target.quantity,
          reason: target.reason,
          authorId: target.author_id,
        }
      : null,
  );
  if (!plan.ok) return { ok: false, errors: { form: plan.message } };
  await recordMovements(trx, {
    authorId: ctx.viewer.id,
    lines: [plan.line],
    refuse: (refusal): InventoryResult => ({
      ok: false,
      errors: { form: reversalMessage(refusal) },
    }),
  });
  await ctx.audit('inventory.movement_reversed', plan.line.variantId, {
    movement_id: plan.line.id,
    reversed_movement_id: input.id,
  });
  return { ok: true };
}

export type MovementItem = {
  id: string;
  variant: { id: string; title: string };
  quantity: number;
  balanceAfter: number;
  reason: string;
  note: string | null;
  /** Whether a later movement cancelled this one. */
  reversed: boolean;
  /** Null also when the viewer may not open purchases. */
  purchaseId: string | null;
  /** Null when the person was removed. */
  author: string | null;
  createdAt: string;
};

/** One page of movements, newest first. */
export async function listMovements(
  ctx: AuthorizedContext,
  query: MovementQuery,
): Promise<{ items: MovementItem[]; next: TimeCursor | null }> {
  const seesPurchases = can(ctx.viewer, 'purchasing.view');
  const { filters, range, cursor } = query;
  if (!range) return { items: [], next: null };
  const db = await getDatabase();
  const rows = await db
    .selectFrom('stock_movements as movement')
    .leftJoin(
      'stock_movements as reversal',
      'reversal.reversed_movement_id',
      'movement.id',
    )
    .select([
      'movement.id',
      'movement.variant_id',
      'movement.quantity',
      'movement.balance_after',
      'movement.reason',
      'movement.note',
      'movement.author_id',
      'movement.purchase_id',
      'movement.created_at',
      'reversal.id as reversal_id',
    ])
    .$if(filters.variantId !== null, (q) =>
      q.where('movement.variant_id', '=', filters.variantId as string),
    )
    .$if(filters.kind !== null, (q) =>
      q.where('movement.quantity', filters.kind === 'entry' ? '>' : '<', 0),
    )
    .$if(filters.reason !== null, (q) =>
      q.where('movement.reason', '=', filters.reason as string),
    )
    .$if(range.from !== null, (q) =>
      q.where('movement.created_at', '>=', range.from as string),
    )
    .$if(range.to !== null, (q) =>
      q.where('movement.created_at', '<', range.to as string),
    )
    .$if(cursor !== null, (q) =>
      q.where((eb) =>
        eb.or([
          eb('movement.created_at', '<', cursor!.occurredAt),
          eb.and([
            eb('movement.created_at', '=', cursor!.occurredAt),
            eb('movement.id', '<', cursor!.id),
          ]),
        ]),
      ),
    )
    .orderBy('movement.created_at', 'desc')
    .orderBy('movement.id', 'desc')
    .limit(MOVEMENT_PAGE_SIZE + 1)
    .execute();
  const page = rows.slice(0, MOVEMENT_PAGE_SIZE);
  const last = page.at(-1);
  const [variants, authors] = await Promise.all([
    listVariants([...new Set(page.map((row) => row.variant_id))]),
    displayNames(page.flatMap((row) => row.author_id ?? [])),
  ]);
  const titles = new Map(variants.map(({ id, title }) => [id, title]));
  return {
    items: page.map((row) => ({
      id: row.id,
      variant: {
        id: row.variant_id,
        title: titles.get(row.variant_id) as string,
      },
      quantity: row.quantity,
      balanceAfter: row.balance_after,
      reason: row.reason,
      note: row.note,
      reversed: row.reversal_id !== null,
      purchaseId: seesPurchases ? row.purchase_id : null,
      author: (row.author_id && authors.get(row.author_id)) || null,
      createdAt: row.created_at,
    })),
    next:
      rows.length > MOVEMENT_PAGE_SIZE && last
        ? { occurredAt: last.created_at, id: last.id }
        : null,
  };
}

/**
 * Whether any of the variants appears in the ledger. The catalog asks
 * this under its product lock before it deletes one.
 */
export async function hasMovements(
  db: Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>,
  variantIds: readonly string[],
): Promise<boolean> {
  if (variantIds.length === 0) return false;
  const row = await db
    .selectFrom('stock_movements')
    .select('id')
    .where('variant_id', 'in', variantIds)
    .limit(1)
    .executeTakeFirst();
  return row !== undefined;
}

/** The same check for a page, outside any transaction. */
export async function variantsHaveMovements(
  _ctx: AuthorizedContext,
  variantIds: readonly string[],
): Promise<boolean> {
  return hasMovements(await getDatabase(), variantIds);
}
