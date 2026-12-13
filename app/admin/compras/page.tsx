import { requirePage } from '@/lib/auth/io/guard';
import { can } from '@/lib/permissions/logic/check';
import { listPurchases } from '@/lib/purchasing/io/purchases';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';
import { parsePurchaseQuery } from '@/lib/purchasing/logic/list-query';

import styles from '../estoque/stock.module.css';
import { PurchasesList } from './purchases-list';

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.view',
  });
  const query = parsePurchaseQuery(await searchParams);
  const [result, suppliers] = await Promise.all([
    listPurchases(ctx, query),
    listSuppliers(ctx),
  ]);
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PurchasesList
          query={query}
          result={result}
          suppliers={suppliers.map(({ id, name }) => ({ id, name }))}
          canEdit={can(ctx.viewer, 'purchasing.edit')}
        />
      </div>
    </div>
  );
}
