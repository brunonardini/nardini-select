import { describe, expect, it } from 'vitest';

import { isManualReason, movementKind } from '@/lib/inventory/logic/reasons';

import { SEED_PRODUCTS } from './catalog';
import { SEED_MOVEMENTS } from './inventory';

describe('inventory seed', () => {
  it('moves seeded variants that are not kits, for reasons staff can use', () => {
    const skus = SEED_PRODUCTS.filter(
      (product) => product.type !== 'kit',
    ).flatMap((product) => product.variants.map((variant) => variant.sku));
    for (const movement of SEED_MOVEMENTS) {
      expect(skus).toContain(movement.sku);
      expect(
        isManualReason(movement.reason, movementKind(movement.quantity)),
        movement.reason,
      ).toBe(true);
    }
  });

  it('never takes a balance below zero', () => {
    const balances = new Map<string, number>();
    for (const { sku, quantity } of SEED_MOVEMENTS) {
      const balance = (balances.get(sku) ?? 0) + quantity;
      expect(balance, sku).toBeGreaterThanOrEqual(0);
      balances.set(sku, balance);
    }
  });
});
