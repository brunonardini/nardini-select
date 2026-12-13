'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import {
  cancelPurchase,
  deletePurchase,
  duplicatePurchaseDraft,
  receivePurchase,
  savePurchase,
} from '@/lib/purchasing/io/purchases';
import type { PurchasingResult } from '@/lib/purchasing/io/result';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';
import {
  purchaseInputSchema,
  type PurchaseInput,
} from '@/lib/purchasing/logic/purchase-input';

const EDIT = { allow: ['active'], permission: 'purchasing.edit' } as const;

const target = z.object({
  id: z.uuid().toLowerCase(),
  version: z.number().int().min(1),
});
type Target = z.infer<typeof target>;

function refresh() {
  revalidatePath(PURCHASES);
  revalidatePath(`${PURCHASES}/[id]`, 'page');
  revalidatePath(`${PURCHASES}/fornecedores`);
}

/** Receiving and cancelling also change the balances and the ledger. */
function refreshStock() {
  refresh();
  revalidatePath('/admin/estoque');
  revalidatePath('/admin/estoque/[variantId]', 'page');
  revalidatePath('/admin/estoque/movimentos');
}

export async function savePurchaseAction(
  input: PurchaseInput,
): Promise<PurchasingResult<{ id: string }>> {
  const result = await withAction(
    'savePurchase',
    EDIT,
    purchaseInputSchema,
    async (ctx, values, trx) =>
      savePurchase(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) refresh();
  return result;
}

export async function deletePurchaseAction(
  input: Target,
): Promise<PurchasingResult> {
  const result = await withAction(
    'deletePurchase',
    EDIT,
    target,
    async (ctx, values, trx) => deletePurchase(ctx, trx, values),
  )(input);
  if (result.ok) refresh();
  return result;
}

export async function duplicatePurchaseAction(
  id: string,
): Promise<PurchasingResult<{ id: string }>> {
  const result = await withAction(
    'duplicatePurchase',
    EDIT,
    target.pick({ id: true }),
    async (ctx, values, trx) =>
      duplicatePurchaseDraft(ctx, trx, { ...values, now: new Date() }),
  )({ id });
  if (result.ok) refresh();
  return result;
}

export async function receivePurchaseAction(
  input: Target,
): Promise<PurchasingResult> {
  const result = await withAction(
    'receivePurchase',
    EDIT,
    target,
    async (ctx, values, trx) =>
      receivePurchase(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) refreshStock();
  return result;
}

export async function cancelPurchaseAction(
  input: Target,
): Promise<PurchasingResult> {
  const result = await withAction(
    'cancelPurchase',
    EDIT,
    target,
    async (ctx, values, trx) =>
      cancelPurchase(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) refreshStock();
  return result;
}
