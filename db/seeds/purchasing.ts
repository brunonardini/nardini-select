import type { Kysely, Transaction } from 'kysely';

import type { DB } from '../schema';

type Database = Kysely<DB> | Transaction<DB>;

/** Fictional companies. The numbers only pass the check digits. */
export const SEED_SUPPLIERS = [
  { name: 'Distribuidora Focinho Feliz', cnpj: '11222333000181' },
  { name: 'Couro & Cia Artesanato', cnpj: '12ABC34501DE35' },
  { name: 'Ateliê Focinho', cnpj: null },
] as const;

type SeedPurchase = {
  supplier: (typeof SEED_SUPPLIERS)[number]['name'];
  purchasedOn: string;
  status: 'draft' | 'received' | 'cancelled';
  documentNumber?: string;
  freightCents: number;
  discountCents: number;
  items: { sku: string; quantity: number; unitCostCents: number }[];
};

/**
 * One purchase in each state. The variants of the received and cancelled
 * ones have no movement in the inventory seed.
 */
export const SEED_PURCHASES: readonly SeedPurchase[] = [
  {
    supplier: 'Distribuidora Focinho Feliz',
    purchasedOn: '2026-06-03',
    status: 'received',
    documentNumber: 'NF 1042',
    freightCents: 3500,
    discountCents: 1200,
    items: [
      { sku: 'SEED-SHAMPOO', quantity: 12, unitCostCents: 1890 },
      { sku: 'SEED-BOLA-G', quantity: 10, unitCostCents: 3150 },
    ],
  },
  {
    supplier: 'Couro & Cia Artesanato',
    purchasedOn: '2026-06-05',
    status: 'cancelled',
    freightCents: 0,
    discountCents: 0,
    items: [{ sku: 'SEED-PH-M-CAR', quantity: 4, unitCostCents: 6200 }],
  },
  {
    supplier: 'Distribuidora Focinho Feliz',
    purchasedOn: '2026-06-10',
    status: 'draft',
    freightCents: 2500,
    discountCents: 0,
    items: [
      { sku: 'SEED-BF-100', quantity: 30, unitCostCents: 1190 },
      { sku: 'SEED-BF-250', quantity: 15, unitCostCents: 2480 },
    ],
  },
];

/** Suppliers and purchases, with the movements the closed ones made. */
export async function seedPurchasing(
  db: Database,
  authorId: string | null,
): Promise<void> {
  const suppliers = await db
    .insertInto('suppliers')
    .values(SEED_SUPPLIERS.map((supplier) => ({ ...supplier })))
    .returning(['id', 'name'])
    .execute();
  const variants = await db
    .selectFrom('product_variants')
    .select(['id', 'sku'])
    .execute();
  const supplierId = (name: string) => {
    const row = suppliers.find((supplier) => supplier.name === name);
    if (!row) throw new Error(`${name} is not in the seed.`);
    return row.id;
  };
  const variantId = (sku: string) => {
    const row = variants.find((variant) => variant.sku === sku);
    if (!row) throw new Error(`${sku} is not in the seed.`);
    return row.id;
  };

  for (const purchase of SEED_PURCHASES) {
    const at = `${purchase.purchasedOn}T15:00:00.000Z`;
    const later = `${purchase.purchasedOn}T18:00:00.000Z`;
    const closed = purchase.status !== 'draft';
    const cancelled = purchase.status === 'cancelled';
    const { id } = await db
      .insertInto('purchases')
      .values({
        supplier_id: supplierId(purchase.supplier),
        status: purchase.status,
        purchased_on: purchase.purchasedOn,
        document_number: purchase.documentNumber ?? null,
        freight_cents: purchase.freightCents,
        discount_cents: purchase.discountCents,
        version: cancelled ? 3 : closed ? 2 : 1,
        author_id: authorId,
        created_at: at,
        updated_at: cancelled ? later : at,
        received_at: closed ? at : null,
        received_by: closed ? authorId : null,
        cancelled_at: cancelled ? later : null,
        cancelled_by: cancelled ? authorId : null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    for (const [index, item] of purchase.items.entries()) {
      const variant = variantId(item.sku);
      await db
        .insertInto('purchase_items')
        .values({
          purchase_id: id,
          variant_id: variant,
          quantity: item.quantity,
          unit_cost_cents: item.unitCostCents,
          position: index + 1,
        })
        .execute();
      if (!closed) continue;
      const entry = await db
        .insertInto('stock_movements')
        .values({
          variant_id: variant,
          quantity: item.quantity,
          balance_after: item.quantity,
          reason: 'compra',
          purchase_id: id,
          author_id: authorId,
          created_at: at,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      if (cancelled) {
        await db
          .insertInto('stock_movements')
          .values({
            variant_id: variant,
            quantity: -item.quantity,
            balance_after: 0,
            reason: 'estorno',
            reversed_movement_id: entry.id,
            purchase_id: id,
            author_id: authorId,
            created_at: later,
          })
          .execute();
      }
      await db
        .insertInto('stock_balances')
        .values({
          variant_id: variant,
          quantity: cancelled ? 0 : item.quantity,
          updated_at: cancelled ? later : at,
        })
        .execute();
    }
  }
}
