import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { can } from '@/lib/permissions/logic/check';
import { listPurchases } from '@/lib/purchasing/io/purchases';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';
import {
  parsePurchaseQuery,
  PURCHASES,
  type PurchaseQuery,
} from '@/lib/purchasing/logic/list-query';

import styles from '../estoque/stock.module.css';
import { PageContent } from '../page-content';
import { PurchasesList } from './purchases-list';

async function Purchases({
  ctx,
  query,
  canEdit,
}: {
  ctx: AuthorizedContext;
  query: PurchaseQuery;
  canEdit: boolean;
}) {
  const [result, suppliers] = await Promise.all([
    listPurchases(ctx, query),
    listSuppliers(ctx),
  ]);
  return (
    <PurchasesList
      query={query}
      result={result}
      suppliers={suppliers.map(({ id, name }) => ({ id, name }))}
      canEdit={canEdit}
    />
  );
}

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
  const canEdit = can(ctx.viewer, 'purchasing.edit');
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader
          title="Compras"
          action={
            canEdit ? (
              <Button
                href={`${PURCHASES}/nova`}
                leadingIcon={<Icon name="purchase" />}
              >
                Nova compra
              </Button>
            ) : undefined
          }
        />
        <PageContent fallback={<ListingSkeleton toolbar />}>
          <Purchases ctx={ctx} query={query} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
