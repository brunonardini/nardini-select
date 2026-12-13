'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  recordMovement,
  reverseMovement,
  type InventoryResult,
} from '@/lib/inventory/io/movements';
import {
  movementInputSchema,
  type MovementInput,
} from '@/lib/inventory/logic/movement-input';

const EDIT = { allow: ['active'], permission: 'inventory.edit' } as const;

function refresh() {
  revalidatePath('/admin/estoque');
  revalidatePath('/admin/estoque/[variantId]', 'page');
  revalidatePath('/admin/estoque/movimentos');
}

export async function recordMovementAction(
  input: MovementInput,
): Promise<InventoryResult> {
  const result = await withAction(
    'recordMovement',
    EDIT,
    movementInputSchema,
    async (ctx, values, trx) => recordMovement(ctx, trx, values),
  )(input);
  if (result.ok) refresh();
  return result;
}

export async function reverseMovementAction(
  id: string,
): Promise<InventoryResult> {
  const result = await withAction(
    'reverseMovement',
    EDIT,
    z.object({ id: z.uuid().toLowerCase() }),
    async (ctx, values, trx) => reverseMovement(ctx, trx, values),
  )({ id });
  if (result.ok) refresh();
  return result;
}
