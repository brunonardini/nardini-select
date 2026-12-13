import { describe, expect, it } from 'vitest';

import { isCnpj } from '@/lib/documents/logic/cnpj';
import { purchaseTotals } from '@/lib/purchasing/logic/totals';

import { SEED_PRODUCTS } from './catalog';
import { SEED_MOVEMENTS } from './inventory';
import { SEED_PURCHASES, SEED_SUPPLIERS } from './purchasing';

describe('purchasing seed', () => {
  it('has valid suppliers', () => {
    for (const { name, cnpj } of SEED_SUPPLIERS) {
      expect(cnpj === null || isCnpj(cnpj), name).toBe(true);
    }
  });

  it('buys seeded variants that are not kits, with a valid discount', () => {
    const skus = SEED_PRODUCTS.filter(
      (product) => product.type !== 'kit',
    ).flatMap((product) => product.variants.map((variant) => variant.sku));
    for (const purchase of SEED_PURCHASES) {
      for (const item of purchase.items) expect(skus).toContain(item.sku);
      expect(purchase.discountCents).toBeLessThanOrEqual(
        purchaseTotals(purchase).itemsCents,
      );
    }
  });

  it('moves each variant for the first time, as the balances assume', () => {
    const moved = SEED_PURCHASES.filter(
      (purchase) => purchase.status !== 'draft',
    ).flatMap((purchase) => purchase.items.map((item) => item.sku));
    expect(new Set(moved).size).toBe(moved.length);
    const manual = SEED_MOVEMENTS.map((movement) => movement.sku);
    for (const sku of moved) expect(manual).not.toContain(sku);
  });
});
