import { randomUUID } from 'node:crypto';

import pg from 'pg';

import { withDatabaseName } from '../database-env';

async function withDb<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');
  const client = new pg.Client({ connectionString: withDatabaseName(url) });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** The stored balance, the sum of the ledger and its quantities in order. */
export async function stockOf(variantId: string): Promise<{
  balance: number;
  sum: number;
  quantities: number[];
}> {
  return withDb(async (client) => {
    const balance = await client.query<{ quantity: number }>(
      'select quantity from stock_balances where variant_id = $1',
      [variantId],
    );
    const movements = await client.query<{ quantity: number }>(
      `select quantity from stock_movements
        where variant_id = $1 order by created_at, id`,
      [variantId],
    );
    const quantities = movements.rows.map((row) => row.quantity);
    return {
      balance: balance.rows[0]?.quantity ?? 0,
      sum: quantities.reduce((total, quantity) => total + quantity, 0),
      quantities,
    };
  });
}

/**
 * `count` entries of one unit, a minute apart from `start`, with the
 * balance they add up to. Use it on a variant without stock.
 */
export async function addEntries(
  variantId: string,
  count: number,
  start = '2026-12-01T12:00:00.000Z',
): Promise<void> {
  await withDb(async (client) => {
    for (let index = 0; index < count; index += 1) {
      await client.query(
        `insert into stock_movements
           (id, variant_id, quantity, balance_after, reason, created_at)
         values ($1, $2, 1, $3, 'ajuste', $4)`,
        [
          randomUUID(),
          variantId,
          index + 1,
          new Date(Date.parse(start) + index * 60_000).toISOString(),
        ],
      );
    }
    await client.query(
      'insert into stock_balances (variant_id, quantity) values ($1, $2)',
      [variantId, count],
    );
  });
}

/** Whether the application's own role may change or delete a movement. */
export async function canRewriteMovements(): Promise<boolean> {
  return withDb(async (client) => {
    const row = await client.query<{ allowed: boolean }>(
      `select has_table_privilege('stock_movements', 'UPDATE')
           or has_table_privilege('stock_movements', 'DELETE') as allowed`,
    );
    return row.rows[0]!.allowed;
  });
}
