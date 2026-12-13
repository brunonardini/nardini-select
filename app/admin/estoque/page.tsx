import { requirePage } from '@/lib/auth/io/guard';
import { listBalances } from '@/lib/inventory/io/balances';
import { parseBalanceQuery } from '@/lib/inventory/logic/balances-query';
import { can } from '@/lib/permissions/logic/check';

import { BalancesList } from './balances-list';
import styles from './stock.module.css';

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
  const { result, choices } = await listBalances(ctx, query);
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <BalancesList
          query={query}
          result={result}
          choices={can(ctx.viewer, 'inventory.edit') ? choices : null}
          canViewCatalog={can(ctx.viewer, 'catalog.view')}
        />
      </div>
    </div>
  );
}
