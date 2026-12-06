import { searchText } from '../../lib/catalog/logic/text.ts';

import { requiredEnv, withClient } from '../provision/sql.ts';

/**
 * Rebuilds `products.search_text` from name, brand and SKUs. Run it after
 * a migration or a manual fix that changed those values outside the app.
 */
const url = requiredEnv('DATABASE_URL');

await withClient(url, async (client) => {
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout = '3s'");
    const products = await client.query<{
      id: string;
      name: string;
      brand: string;
      search_text: string;
    }>(
      `SELECT p.id, p.name, b.name AS brand, p.search_text
         FROM products p
         JOIN brands b ON b.id = p.brand_id
        ORDER BY p.id
          FOR UPDATE OF p`,
    );
    const variants = await client.query<{ product_id: string; sku: string }>(
      `SELECT product_id, sku
         FROM product_variants
        WHERE sku IS NOT NULL
        ORDER BY product_id, position`,
    );
    let changed = 0;
    for (const product of products.rows) {
      const next = searchText({
        name: product.name,
        brand: product.brand,
        skus: variants.rows
          .filter((row) => row.product_id === product.id)
          .map((row) => row.sku),
      });
      if (next === product.search_text) continue;
      await client.query('UPDATE products SET search_text = $2 WHERE id = $1', [
        product.id,
        next,
      ]);
      changed += 1;
    }
    await client.query('COMMIT');
    console.log(
      `Reindex complete! ${changed} of ${products.rows.length} products changed.`,
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
});
