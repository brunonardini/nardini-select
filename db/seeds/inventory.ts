import type { Kysely, Transaction } from 'kysely';

import type { DB } from '../schema';

type Database = Kysely<DB> | Transaction<DB>;

type SeedMovement = {
  sku: string;
  quantity: number;
  reason: string;
  note?: string;
};

/** In order. Seed products without a movement show “Sem estoque”. */
export const SEED_MOVEMENTS: readonly SeedMovement[] = [
  { sku: 'SEED-BF-100', quantity: 40, reason: 'saldo_inicial' },
  { sku: 'SEED-BF-250', quantity: 18, reason: 'saldo_inicial' },
  { sku: 'SEED-BOLA-M', quantity: 12, reason: 'saldo_inicial' },
  { sku: 'SEED-CLICK', quantity: 5, reason: 'saldo_inicial' },
  { sku: 'SEED-BF-100', quantity: -3, reason: 'venda_avulsa' },
  {
    sku: 'SEED-BOLA-M',
    quantity: -1,
    reason: 'perda',
    note: 'Embalagem rasgada no transporte.',
  },
  { sku: 'SEED-CLICK', quantity: -5, reason: 'venda_avulsa' },
];

/** Movements an hour apart, and the balances they add up to. */
export async function seedInventory(
  db: Database,
  authorId: string | null,
): Promise<void> {
  const variants = await db
    .selectFrom('product_variants')
    .select(['id', 'sku'])
    .where(
      'sku',
      'in',
      SEED_MOVEMENTS.map((movement) => movement.sku),
    )
    .execute();
  const idOf = new Map(variants.map((variant) => [variant.sku, variant.id]));
  const balances = new Map<string, { quantity: number; at: string }>();
  for (const [index, movement] of SEED_MOVEMENTS.entries()) {
    const variantId = idOf.get(movement.sku);
    if (!variantId) throw new Error(`${movement.sku} is not in the seed.`);
    const at = new Date(Date.UTC(2026, 5, 2, 12 + index)).toISOString();
    const quantity =
      (balances.get(variantId)?.quantity ?? 0) + movement.quantity;
    balances.set(variantId, { quantity, at });
    await db
      .insertInto('stock_movements')
      .values({
        variant_id: variantId,
        quantity: movement.quantity,
        balance_after: quantity,
        reason: movement.reason,
        note: movement.note ?? null,
        author_id: authorId,
        created_at: at,
      })
      .execute();
  }
  await db
    .insertInto('stock_balances')
    .values(
      [...balances].map(([variantId, { quantity, at }]) => ({
        variant_id: variantId,
        quantity,
        updated_at: at,
      })),
    )
    .execute();
}
