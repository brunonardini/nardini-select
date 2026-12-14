import 'server-only';

import { sql, type Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { getDatabase } from '@/lib/db/io/client';
import {
  checkSupplier,
  type SupplierInput,
} from '@/lib/purchasing/logic/supplier-input';

import { refusal, type PurchasingResult } from './result';

export type SupplierItem = {
  id: string;
  name: string;
  cnpj: string | null;
  purchaseCount: number;
};

const MISSING = 'Fornecedor não encontrado. Recarregue a página.';

export async function listSuppliers(
  ctx: AuthorizedContext,
): Promise<SupplierItem[]> {
  void ctx;
  const db = await getDatabase();
  const rows = await db
    .selectFrom('suppliers')
    .select(['id', 'name', 'cnpj'])
    .select((eb) =>
      eb
        .selectFrom('purchases')
        .select(eb.fn.countAll<string>().as('total'))
        .whereRef('purchases.supplier_id', '=', 'suppliers.id')
        .as('purchase_count'),
    )
    .orderBy(sql`lower(name)`)
    .execute();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    cnpj: row.cnpj,
    purchaseCount: Number(row.purchase_count),
  }));
}

/** Creates or changes a supplier. */
export async function saveSupplier(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: SupplierInput & { now: Date },
): Promise<PurchasingResult<{ id: string }>> {
  const checked = checkSupplier(input);
  if (!checked.ok) return checked;
  const { name, cnpj } = checked;
  if (input.id) {
    const current = await trx
      .selectFrom('suppliers')
      .select('id')
      .where('id', '=', input.id)
      .forUpdate()
      .executeTakeFirst();
    if (!current) return refusal('form', MISSING);
  }
  // Checked first: a unique violation would abort the whole transaction.
  const taken = await trx
    .selectFrom('suppliers')
    .select(['name', 'cnpj'])
    .where((eb) =>
      eb.or([
        eb(sql<string>`lower(name)`, '=', sql<string>`lower(${name})`),
        ...(cnpj ? [eb('cnpj', '=', cnpj)] : []),
      ]),
    )
    .$if(Boolean(input.id), (query) =>
      query.where('id', '<>', input.id as string),
    )
    .execute();
  if (taken.length > 0) {
    return cnpj && taken.some((row) => row.cnpj === cnpj)
      ? refusal('cnpj', 'Já existe um fornecedor com esse CNPJ.')
      : refusal('name', 'Já existe um fornecedor com esse nome.');
  }

  const now = input.now.toISOString();
  let id = input.id;
  if (id) {
    await trx
      .updateTable('suppliers')
      .set({ name, cnpj, updated_at: now })
      .where('id', '=', id)
      .execute();
  } else {
    const row = await trx
      .insertInto('suppliers')
      .values({ name, cnpj, created_at: now, updated_at: now })
      .returning('id')
      .executeTakeFirstOrThrow();
    id = row.id;
  }
  await ctx.audit('purchasing.supplier_saved', id, {});
  return { ok: true, id };
}

/** Deletes a supplier no purchase uses. */
export async function deleteSupplier(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string },
): Promise<PurchasingResult> {
  const supplier = await trx
    .selectFrom('suppliers')
    .select('id')
    .where('id', '=', input.id)
    .forUpdate()
    .executeTakeFirst();
  if (!supplier) return refusal('form', MISSING);
  const used = await trx
    .selectFrom('purchases')
    .select('id')
    .where('supplier_id', '=', input.id)
    .limit(1)
    .executeTakeFirst();
  if (used) return refusal('form', 'Este fornecedor tem compras.');
  await trx.deleteFrom('suppliers').where('id', '=', input.id).execute();
  await ctx.audit('purchasing.supplier_deleted', input.id, {});
  return { ok: true };
}
