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

export async function createSupplier(
  token: string,
): Promise<{ id: string; name: string }> {
  const name = `Fornecedor ${token}`;
  return withDb(async (client) => {
    const row = await client.query<{ id: string }>(
      'insert into suppliers (name) values ($1) returning id',
      [name],
    );
    return { id: row.rows[0]!.id, name };
  });
}

/** A draft dated 2026-06-01, with one item per variant at R$ 10,00. */
export async function createPurchase(
  supplierId: string,
  items: { variantId: string; quantity: number }[],
): Promise<string> {
  return withDb(async (client) => {
    const row = await client.query<{ id: string }>(
      `insert into purchases (supplier_id, purchased_on)
       values ($1, '2026-06-01') returning id`,
      [supplierId],
    );
    const id = row.rows[0]!.id;
    for (const [index, item] of items.entries()) {
      await client.query(
        `insert into purchase_items
           (purchase_id, variant_id, quantity, unit_cost_cents, position)
         values ($1, $2, $3, 1000, $4)`,
        [id, item.variantId, item.quantity, index + 1],
      );
    }
    return id;
  });
}

/** What is stored, or null once the purchase is gone. */
export async function purchaseRow(id: string): Promise<{
  status: string;
  version: number;
  document_number: string | null;
  quantities: number[];
} | null> {
  return withDb(async (client) => {
    const row = await client.query<{
      status: string;
      version: number;
      document_number: string | null;
      quantities: number[];
    }>(
      `select status, version, document_number,
              array(select quantity from purchase_items
                     where purchase_id = purchases.id order by position)
                as quantities
         from purchases where id = $1`,
      [id],
    );
    return row.rows[0] ?? null;
  });
}

/** Changes a draft behind an open page, as another person's save does. */
export async function bumpPurchase(id: string): Promise<void> {
  await withDb((client) =>
    client.query('update purchases set version = version + 1 where id = $1', [
      id,
    ]),
  );
}

export async function deactivateVariant(id: string): Promise<void> {
  await withDb((client) =>
    client.query(
      'update product_variants set is_active = false where id = $1',
      [id],
    ),
  );
}
