export type PurchaseAmounts = {
  items: readonly { quantity: number; unitCostCents: number }[];
  freightCents: number;
  discountCents: number;
};

/**
 * Units and centavos of a purchase. The largest one the limits allow,
 * 100 items of 9.999 units at R$ 100.000,00, is far below the largest
 * integer JavaScript keeps exact.
 */
export function purchaseTotals(purchase: PurchaseAmounts): {
  units: number;
  itemsCents: number;
  totalCents: number;
} {
  let units = 0;
  let itemsCents = 0;
  for (const { quantity, unitCostCents } of purchase.items) {
    units += quantity;
    itemsCents += quantity * unitCostCents;
  }
  return {
    units,
    itemsCents,
    totalCents: itemsCents + purchase.freightCents - purchase.discountCents,
  };
}

/** “2 de 5 itens conferidos”, while the goods are checked. */
export function checkedText(checked: number, total: number): string {
  return total === 1
    ? `${checked} de 1 item conferido`
    : `${checked} de ${total} itens conferidos`;
}

export function itemCountText(count: number): string {
  return count === 1 ? '1 item' : `${count} itens`;
}
