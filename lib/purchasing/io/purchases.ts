import 'server-only';

import { randomUUID } from 'node:crypto';

import type { Transaction } from 'kysely';

import type { DB } from '@/db/schema';
import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { listVariants, lockVariants } from '@/lib/catalog/public';
import { saoPauloDay } from '@/lib/dates/logic/sao-paulo';
import { getDatabase } from '@/lib/db/io/client';
import { purchaseEntries, recordMovements } from '@/lib/inventory/public';
import {
  PURCHASE_STATUS_SLUGS,
  type PurchaseQuery,
} from '@/lib/purchasing/logic/list-query';
import {
  checkPurchase,
  duplicatePurchase,
  purchaseChoices,
  type PurchaseInput,
  type PurchaseValues,
} from '@/lib/purchasing/logic/purchase-input';
import {
  MISSING_PURCHASE,
  purchaseRefusal,
  type PurchaseStatus,
} from '@/lib/purchasing/logic/status';
import {
  cancellationLines,
  cancellationMessage,
  receiptLines,
  receiptMessage,
} from '@/lib/purchasing/logic/stock';
import { purchaseTotals } from '@/lib/purchasing/logic/totals';
import { displayNames } from '@/lib/users/public';

import { refusal, type PurchasingResult } from './result';

type Reader = Awaited<ReturnType<typeof getDatabase>> | Transaction<DB>;

/** The saved purchase an action is about, and the version it was read at. */
type Target = { id: string; version: number };

async function loadItems(db: Reader, purchaseIds: readonly string[]) {
  if (purchaseIds.length === 0) return [];
  return db
    .selectFrom('purchase_items')
    .select([
      'purchase_id as purchaseId',
      'variant_id as variantId',
      'quantity',
      'unit_cost_cents as unitCostCents',
    ])
    .where('purchase_id', 'in', purchaseIds)
    .orderBy('purchase_id')
    .orderBy('position')
    .execute();
}

export type PurchaseItem = {
  id: string;
  version: number;
  supplier: string;
  purchasedOn: string;
  status: PurchaseStatus;
  itemCount: number;
  units: number;
  totalCents: number;
};

/** One page of purchases, by purchase date. */
export async function listPurchases(
  ctx: AuthorizedContext,
  query: PurchaseQuery,
): Promise<{ items: PurchaseItem[]; total: number; page: number }> {
  void ctx;
  const db = await getDatabase();
  const matching = db
    .selectFrom('purchases')
    .$if(query.supplierId !== null, (q) =>
      q.where('purchases.supplier_id', '=', query.supplierId as string),
    )
    .$if(query.status !== null, (q) =>
      q.where(
        'purchases.status',
        '=',
        PURCHASE_STATUS_SLUGS[
          query.status as keyof typeof PURCHASE_STATUS_SLUGS
        ],
      ),
    );
  const { count } = await matching
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  const total = Number(count);
  const page = Math.min(
    query.page,
    Math.max(1, Math.ceil(total / query.pageSize)),
  );
  const rows = await matching
    .innerJoin('suppliers', 'suppliers.id', 'purchases.supplier_id')
    .select([
      'purchases.id',
      'purchases.version',
      'purchases.status',
      'purchases.purchased_on',
      'purchases.freight_cents',
      'purchases.discount_cents',
      'suppliers.name as supplier',
    ])
    .orderBy('purchases.purchased_on', query.direction)
    .orderBy('purchases.created_at', query.direction)
    .orderBy('purchases.id', query.direction)
    .limit(query.pageSize)
    .offset((page - 1) * query.pageSize)
    .execute();
  const items = await loadItems(
    db,
    rows.map((row) => row.id),
  );
  return {
    total,
    page,
    items: rows.map((row) => {
      const own = items.filter((item) => item.purchaseId === row.id);
      const { units, totalCents } = purchaseTotals({
        items: own,
        freightCents: row.freight_cents,
        discountCents: Number(row.discount_cents),
      });
      return {
        id: row.id,
        version: row.version,
        supplier: row.supplier,
        purchasedOn: row.purchased_on,
        status: row.status as PurchaseStatus,
        itemCount: own.length,
        units,
        totalCents,
      };
    }),
  };
}

type PurchaseEvent = {
  at: string;
  /** Null when the person was removed. */
  by: string | null;
};

export type PurchaseDetail = Omit<PurchaseValues, 'items'> & {
  id: string;
  version: number;
  status: PurchaseStatus;
  supplier: string;
  items: {
    variantId: string;
    title: string;
    sku: string | null;
    quantity: number;
    unitCostCents: number;
  }[];
  created: PurchaseEvent;
  received: PurchaseEvent | null;
  cancelled: PurchaseEvent | null;
};

export async function getPurchase(
  ctx: AuthorizedContext,
  id: string,
): Promise<PurchaseDetail | null> {
  void ctx;
  const db = await getDatabase();
  const row = await db
    .selectFrom('purchases')
    .innerJoin('suppliers', 'suppliers.id', 'purchases.supplier_id')
    .selectAll('purchases')
    .select('suppliers.name as supplier')
    .where('purchases.id', '=', id)
    .executeTakeFirst();
  if (!row) return null;
  const items = await loadItems(db, [id]);
  const [variants, names] = await Promise.all([
    listVariants(items.map((item) => item.variantId)),
    displayNames(
      [row.author_id, row.received_by, row.cancelled_by].flatMap(
        (person) => person ?? [],
      ),
    ),
  ]);
  const facts = new Map(variants.map((variant) => [variant.id, variant]));
  const event = (at: string, by: string | null): PurchaseEvent => ({
    at,
    by: (by && names.get(by)) || null,
  });
  return {
    id: row.id,
    version: row.version,
    status: row.status as PurchaseStatus,
    supplierId: row.supplier_id,
    supplier: row.supplier,
    purchasedOn: row.purchased_on,
    documentNumber: row.document_number,
    note: row.note,
    freightCents: row.freight_cents,
    discountCents: Number(row.discount_cents),
    items: items.map((item) => ({
      variantId: item.variantId,
      title: facts.get(item.variantId)?.title ?? '',
      sku: facts.get(item.variantId)?.sku ?? null,
      quantity: item.quantity,
      unitCostCents: item.unitCostCents,
    })),
    created: event(row.created_at, row.author_id),
    received: row.received_at ? event(row.received_at, row.received_by) : null,
    cancelled: row.cancelled_at
      ? event(row.cancelled_at, row.cancelled_by)
      : null,
  };
}

/** What an item of the purchase can be, for the form. */
export async function listPurchaseChoices(
  ctx: AuthorizedContext,
  savedVariantIds: readonly string[],
): Promise<{ value: string; label: string }[]> {
  void ctx;
  return purchaseChoices(await listVariants(), savedVariantIds);
}

/**
 * Locks the purchase for the rest of the transaction. Every action on a
 * saved purchase starts here, before products and balances are locked.
 */
async function lockPurchase(trx: Transaction<DB>, id: string) {
  return trx
    .selectFrom('purchases')
    .selectAll()
    .where('id', '=', id)
    .forUpdate()
    .executeTakeFirst();
}

async function insertItems(
  trx: Transaction<DB>,
  purchaseId: string,
  items: PurchaseValues['items'],
): Promise<void> {
  await trx
    .insertInto('purchase_items')
    .values(
      items.map((item, index) => ({
        purchase_id: purchaseId,
        variant_id: item.variantId,
        quantity: item.quantity,
        unit_cost_cents: item.unitCostCents,
        position: index + 1,
      })),
    )
    .execute();
}

function columns(values: PurchaseValues) {
  return {
    supplier_id: values.supplierId,
    purchased_on: values.purchasedOn,
    document_number: values.documentNumber,
    note: values.note,
    freight_cents: values.freightCents,
    discount_cents: values.discountCents,
  };
}

async function insertPurchase(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  values: PurchaseValues,
  now: Date,
): Promise<string> {
  const row = await trx
    .insertInto('purchases')
    .values({
      ...columns(values),
      author_id: ctx.viewer.id,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  await insertItems(trx, row.id, values.items);
  return row.id;
}

/** Creates a draft, or replaces the contents of a saved one. */
export async function savePurchase(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: PurchaseInput & { now: Date },
): Promise<PurchasingResult<{ id: string }>> {
  const { saved, now } = input;
  let savedVariantIds: string[] = [];
  if (saved) {
    const refused = purchaseRefusal(
      'save',
      await lockPurchase(trx, saved.id),
      saved.version,
    );
    if (refused) return refusal('form', refused);
    const items = await loadItems(trx, [saved.id]);
    savedVariantIds = items.map((item) => item.variantId);
  }
  // The lock keeps the supplier from being deleted before the commit.
  const supplier = input.supplierId
    ? await trx
        .selectFrom('suppliers')
        .select('id')
        .where('id', '=', input.supplierId)
        .forKeyShare()
        .executeTakeFirst()
    : undefined;
  // The same lock the ledger takes: the catalog cannot delete a variant
  // between this check and the commit.
  const variants = await lockVariants(
    trx,
    input.items.flatMap((item) => item.variantId || []),
  );
  const checked = checkPurchase(input, {
    today: saoPauloDay(now),
    supplierExists: supplier !== undefined,
    variants,
    savedVariantIds,
  });
  if (!checked.ok) return checked;

  if (!saved) {
    const id = await insertPurchase(ctx, trx, checked.values, now);
    await ctx.audit('purchasing.purchase_created', id, {});
    return { ok: true, id };
  }
  await trx
    .updateTable('purchases')
    .set({
      ...columns(checked.values),
      version: saved.version + 1,
      updated_at: now.toISOString(),
    })
    .where('id', '=', saved.id)
    .execute();
  await trx
    .deleteFrom('purchase_items')
    .where('purchase_id', '=', saved.id)
    .execute();
  await insertItems(trx, saved.id, checked.values.items);
  await ctx.audit('purchasing.purchase_updated', saved.id, {});
  return { ok: true, id: saved.id };
}

export async function deletePurchase(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: Target,
): Promise<PurchasingResult> {
  const refused = purchaseRefusal(
    'delete',
    await lockPurchase(trx, input.id),
    input.version,
  );
  if (refused) return refusal('form', refused);
  await trx.deleteFrom('purchases').where('id', '=', input.id).execute();
  await ctx.audit('purchasing.purchase_deleted', input.id, {});
  return { ok: true };
}

/** Copies a purchase in any state into a new draft dated today. */
export async function duplicatePurchaseDraft(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: { id: string; now: Date },
): Promise<PurchasingResult<{ id: string }>> {
  const source = await lockPurchase(trx, input.id);
  if (!source) return refusal('form', MISSING_PURCHASE);
  const items = await loadItems(trx, [source.id]);
  const values = duplicatePurchase(
    {
      supplierId: source.supplier_id,
      purchasedOn: source.purchased_on,
      documentNumber: source.document_number,
      note: source.note,
      freightCents: source.freight_cents,
      discountCents: Number(source.discount_cents),
      items,
    },
    saoPauloDay(input.now),
  );
  const id = await insertPurchase(ctx, trx, values, input.now);
  await ctx.audit('purchasing.purchase_duplicated', id, {
    source_id: source.id,
  });
  return { ok: true, id };
}

/** Titles for the message of a refusal the ledger may answer with. */
async function variantTitles(
  trx: Transaction<DB>,
  variantIds: readonly string[],
): Promise<Map<string, string>> {
  const variants = await lockVariants(trx, variantIds);
  return new Map(variants.map(({ id, title }) => [id, title]));
}

/** Writes one entry per item and closes the purchase to edits. */
export async function receivePurchase(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: Target & { now: Date },
): Promise<PurchasingResult> {
  const refused = purchaseRefusal(
    'receive',
    await lockPurchase(trx, input.id),
    input.version,
  );
  if (refused) return refusal('form', refused);
  const items = await loadItems(trx, [input.id]);
  const titles = await variantTitles(
    trx,
    items.map((item) => item.variantId),
  );
  await recordMovements(trx, {
    authorId: ctx.viewer.id,
    lines: receiptLines(
      input.id,
      items.map((item) => ({ ...item, movementId: randomUUID() })),
    ),
    refuse: (reason) => refusal('form', receiptMessage(reason, titles)),
  });
  const now = input.now.toISOString();
  await trx
    .updateTable('purchases')
    .set({
      status: 'received' satisfies PurchaseStatus,
      received_at: now,
      received_by: ctx.viewer.id,
      updated_at: now,
      version: input.version + 1,
    })
    .where('id', '=', input.id)
    .execute();
  await ctx.audit('purchasing.purchase_received', input.id, countsOf(items));
  return { ok: true };
}

/** Reverses every entry of a received purchase. Nothing undoes it. */
export async function cancelPurchase(
  ctx: AuthorizedContext,
  trx: Transaction<DB>,
  input: Target & { now: Date },
): Promise<PurchasingResult> {
  const refused = purchaseRefusal(
    'cancel',
    await lockPurchase(trx, input.id),
    input.version,
  );
  if (refused) return refusal('form', refused);
  const entries = await purchaseEntries(trx, input.id);
  const titles = await variantTitles(
    trx,
    entries.map((entry) => entry.variantId),
  );
  await recordMovements(trx, {
    authorId: ctx.viewer.id,
    lines: cancellationLines(
      input.id,
      entries.map((entry) => ({
        movementId: randomUUID(),
        entryId: entry.id,
        variantId: entry.variantId,
        quantity: entry.quantity,
      })),
    ),
    refuse: (reason) => refusal('form', cancellationMessage(reason, titles)),
  });
  const now = input.now.toISOString();
  await trx
    .updateTable('purchases')
    .set({
      status: 'cancelled' satisfies PurchaseStatus,
      cancelled_at: now,
      cancelled_by: ctx.viewer.id,
      updated_at: now,
      version: input.version + 1,
    })
    .where('id', '=', input.id)
    .execute();
  await ctx.audit('purchasing.purchase_cancelled', input.id, countsOf(entries));
  return { ok: true };
}

function countsOf(lines: readonly { quantity: number }[]) {
  return {
    item_count: lines.length,
    unit_count: lines.reduce((total, line) => total + line.quantity, 0),
  };
}

/**
 * Whether any purchase has one of the variants. The catalog asks this
 * under its product lock before it deletes one.
 */
export async function hasPurchaseItems(
  db: Reader,
  variantIds: readonly string[],
): Promise<boolean> {
  if (variantIds.length === 0) return false;
  const row = await db
    .selectFrom('purchase_items')
    .select('id')
    .where('variant_id', 'in', variantIds)
    .limit(1)
    .executeTakeFirst();
  return row !== undefined;
}

/** The same check for a page, outside any transaction. */
export async function variantsHavePurchases(
  _ctx: AuthorizedContext,
  variantIds: readonly string[],
): Promise<boolean> {
  return hasPurchaseItems(await getDatabase(), variantIds);
}
