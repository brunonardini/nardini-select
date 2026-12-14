import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listBalances } from '@/lib/inventory/io/balances';
import {
  parseBalanceQuery,
  type BalanceQuery,
} from '@/lib/inventory/logic/balances-query';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../page-content';
import { BalancesList } from './balances-list';
import styles from './stock.module.css';

async function Balances({
  ctx,
  query,
  canEdit,
}: {
  ctx: AuthorizedContext;
  query: BalanceQuery;
  canEdit: boolean;
}) {
  const { result, choices } = await listBalances(ctx, query);
  return (
    <BalancesList
      query={query}
      result={result}
      choices={canEdit ? choices : null}
      canViewCatalog={can(ctx.viewer, 'catalog.view')}
    />
  );
}

export default async function BalancesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'inventory.view',
  });
  const query = parseBalanceQuery(await searchParams);
  const canEdit = can(ctx.viewer, 'inventory.edit');
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageContent
          fallback={
            <>
              <PageHeader
                title="Saldos de estoque"
                action={
                  canEdit ? (
                    <Button disabled leadingIcon={<Icon name="movement" />}>
                      Novo movimento
                    </Button>
                  ) : undefined
                }
              />
              <ListingSkeleton toolbar />
            </>
          }
        >
          <Balances ctx={ctx} query={query} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
