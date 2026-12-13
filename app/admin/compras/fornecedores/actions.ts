'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { withAction } from '@/lib/auth/io/guard';
import type { PurchasingResult } from '@/lib/purchasing/io/result';
import { deleteSupplier, saveSupplier } from '@/lib/purchasing/io/suppliers';
import {
  supplierInputSchema,
  type SupplierInput,
} from '@/lib/purchasing/logic/supplier-input';

const PAGE = '/admin/compras/fornecedores';
const EDIT = { allow: ['active'], permission: 'purchasing.edit' } as const;

export async function saveSupplierAction(
  input: SupplierInput,
): Promise<PurchasingResult<{ id: string }>> {
  const result = await withAction(
    'saveSupplier',
    EDIT,
    supplierInputSchema,
    async (ctx, values, trx) =>
      saveSupplier(ctx, trx, { ...values, now: new Date() }),
  )(input);
  if (result.ok) {
    revalidatePath(PAGE);
    revalidatePath('/admin/compras');
  }
  return result;
}

export async function deleteSupplierAction(
  id: string,
): Promise<PurchasingResult> {
  const result = await withAction(
    'deleteSupplier',
    EDIT,
    z.object({ id: z.uuid().toLowerCase() }),
    async (ctx, values, trx) => deleteSupplier(ctx, trx, values),
  )({ id });
  if (result.ok) revalidatePath(PAGE);
  return result;
}
