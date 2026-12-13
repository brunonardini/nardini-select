import { formatPrice } from '@/lib/catalog/logic/numbers';
import { unitsText } from '@/lib/inventory/logic/reasons';

import styles from './purchases.module.css';

/** The sums below freight and discount. */
export function PurchaseTotals({
  units,
  itemsCents,
  totalCents,
}: {
  units: number;
  itemsCents: number;
  totalCents: number;
}) {
  return (
    <dl className={styles.totals}>
      <div>
        <dt>Itens ({unitsText(units)})</dt>
        <dd>{formatPrice(itemsCents)}</dd>
      </div>
      <div className={styles.total}>
        <dt>Total da compra</dt>
        <dd>{formatPrice(totalCents)}</dd>
      </div>
    </dl>
  );
}
