import { Alert } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listStockChoices } from '@/lib/inventory/io/balances';
import { listMovements } from '@/lib/inventory/io/movements';
import {
  movementFilterCount,
  movementsHref,
  NO_FILTERS,
  parseMovementQuery,
  type MovementQuery,
} from '@/lib/inventory/logic/movements-query';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../../page-content';
import { MovementsList } from '../movements-list';
import styles from '../stock.module.css';
import { MovementsToolbar } from './filters';

async function Movements({
  ctx,
  query,
}: {
  ctx: AuthorizedContext;
  query: MovementQuery;
}) {
  const [{ items, next }, choices] = await Promise.all([
    listMovements(ctx, query),
    listStockChoices(ctx),
  ]);
  const { filters, cursor } = query;
  return (
    <>
      <MovementsToolbar filters={filters} choices={choices} />
      {query.range ? null : (
        <Alert variant="warning" title="Período inválido">
          Confira as datas De e Até e aplique os filtros de novo.
        </Alert>
      )}
      <MovementsList
        items={items}
        showVariant
        canEdit={can(ctx.viewer, 'inventory.edit')}
        firstHref={cursor ? movementsHref(filters, null) : null}
        nextHref={next ? movementsHref(filters, next) : null}
        empty={
          cursor ? (
            <EmptySearch
              title="Nenhum registro nesta página."
              description="Volte à primeira página para continuar."
            >
              <Button href={movementsHref(filters, null)} variant="outline">
                Voltar à primeira página
              </Button>
            </EmptySearch>
          ) : movementFilterCount(filters) > 0 ? (
            <EmptySearch description="Não encontramos movimentos para este período e filtros.">
              <Button href={movementsHref(NO_FILTERS, null)} variant="outline">
                Limpar filtros
              </Button>
            </EmptySearch>
          ) : (
            <EmptyState description="As entradas e saídas de estoque vão aparecer aqui." />
          )
        }
      />
    </>
  );
}

export default async function MovementsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'inventory.view',
  });
  const query = parseMovementQuery(await searchParams);

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader title="Movimentos de estoque" />
        <PageContent fallback={<ListingSkeleton toolbar />}>
          <Movements ctx={ctx} query={query} />
        </PageContent>
      </div>
    </div>
  );
}
