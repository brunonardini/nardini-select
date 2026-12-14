import { describe, expect, it } from 'vitest';

import { DISCOUNT_MAX } from './purchase-input';
import { checkedText, itemCountText, purchaseTotals } from './totals';

describe('purchaseTotals', () => {
  it('adds items and freight, and takes the discount off', () => {
    expect(
      purchaseTotals({
        items: [
          { quantity: 3, unitCostCents: 1050 },
          { quantity: 2, unitCostCents: 0 },
        ],
        freightCents: 500,
        discountCents: 150,
      }),
    ).toEqual({ units: 5, itemsCents: 3150, totalCents: 3500 });
    expect(
      purchaseTotals({ items: [], freightCents: 0, discountCents: 0 }),
    ).toEqual({ units: 0, itemsCents: 0, totalCents: 0 });
  });

  it('stays exact at the largest purchase the limits allow', () => {
    const { itemsCents, totalCents } = purchaseTotals({
      items: Array.from({ length: 100 }, () => ({
        quantity: 9_999,
        unitCostCents: 10_000_000,
      })),
      freightCents: 10_000_000,
      discountCents: 1,
    });
    expect(itemsCents).toBe(DISCOUNT_MAX);
    expect(totalCents).toBe(9_999_009_999_999);
    expect(Number.isSafeInteger(totalCents)).toBe(true);
  });

  it('counts items in words', () => {
    expect(itemCountText(1)).toBe('1 item');
    expect(itemCountText(2)).toBe('2 itens');
    expect(checkedText(0, 1)).toBe('0 de 1 item conferido');
    expect(checkedText(2, 5)).toBe('2 de 5 itens conferidos');
  });
});
