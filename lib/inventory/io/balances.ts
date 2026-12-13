import 'server-only';

import type { AuthorizedContext } from '@/lib/auth/io/guard';
import { listVariants, type VariantFacts } from '@/lib/catalog/public';
import { getDatabase } from '@/lib/db/io/client';
import {
  balancePage,
  variantChoices,
  type BalanceItem,
  type BalanceQuery,
} from '@/lib/inventory/logic/balances-query';
import { isStockable } from '@/lib/inventory/logic/plan';

/** One page of balances, and every variant a movement can be made for. */
export async function listBalances(
  ctx: AuthorizedContext,
  query: BalanceQuery,
): Promise<{
  result: { items: BalanceItem[]; total: number; page: number };
  choices: { value: string; label: string }[];
}> {
  void ctx;
  const db = await getDatabase();
  const [variants, balances] = await Promise.all([
    listVariants(),
    db
      .selectFrom('stock_balances')
      .select(['variant_id', 'quantity'])
      .execute(),
  ]);
  return {
    result: balancePage(
      variants,
      new Map(balances.map((row) => [row.variant_id, row.quantity])),
      query,
    ),
    choices: variantChoices(variants),
  };
}

/** Every stockable variant, for the movement filter. */
export async function listStockChoices(
  ctx: AuthorizedContext,
): Promise<{ value: string; label: string }[]> {
  void ctx;
  return variantChoices(await listVariants());
}

/** A variant and its balance, or null when it has no stock of its own. */
export async function getVariantStock(
  ctx: AuthorizedContext,
  id: string,
): Promise<{ variant: VariantFacts; balance: number } | null> {
  void ctx;
  const [variant] = await listVariants([id]);
  if (!variant || !isStockable(variant.productType)) return null;
  const db = await getDatabase();
  const row = await db
    .selectFrom('stock_balances')
    .select('quantity')
    .where('variant_id', '=', id)
    .executeTakeFirst();
  return { variant, balance: row?.quantity ?? 0 };
}
