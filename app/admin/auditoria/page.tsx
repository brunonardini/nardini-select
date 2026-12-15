import { Alert } from '@/components/alert/alert';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { loadAuditPeople, searchAudit } from '@/lib/audit/io/search';
import {
  auditFilterCount,
  auditHref,
  parseAuditQuery,
  type AuditQuery,
} from '@/lib/audit/logic/query';
import { renderKnownAudit, shownPerson } from '@/lib/audit/logic/render';

import { PageContent } from '../page-content';
import styles from './audit.module.css';
import { AuditToolbar, ENTITY_LABELS } from './filters';

async function Events({
  ctx,
  query,
}: {
  ctx: AuthorizedContext;
  query: AuditQuery;
}) {
  const { rows, next } = await searchAudit(ctx, query);
  const people = await loadAuditPeople(
    rows.flatMap((row) => [row.actorId, row.entityId ?? '']),
  );
  const filtered = auditFilterCount(query.filters) > 0;
  return (
    <>
      <CardGrid>
        {rows.length === 0 ? (
          filtered || query.cursor ? (
            <EmptySearch
              title={query.cursor ? 'Nenhum registro nesta página.' : undefined}
              description={
                query.cursor
                  ? 'Volte à primeira página para continuar.'
                  : 'Não encontramos eventos para este período e filtros.'
              }
            >
              <Button
                href={
                  query.cursor
                    ? auditHref(query.filters, null)
                    : '/admin/auditoria'
                }
                variant="outline"
              >
                {query.cursor ? 'Voltar à primeira página' : 'Limpar filtros'}
              </Button>
            </EmptySearch>
          ) : (
            <EmptyState description="Ainda não há eventos neste período." />
          )
        ) : (
          <CardGridList>
            {rows.map((row) => {
              const actor =
                row.actorType === 'system'
                  ? 'Sistema'
                  : shownPerson(people.get(row.actorId) ?? null);
              const user =
                row.entityType === 'user'
                  ? shownPerson(people.get(row.entityId ?? '') ?? null)
                  : null;
              const type = row.entityType as keyof typeof ENTITY_LABELS;
              return (
                <Card
                  key={row.id}
                  title={`${actor} ${renderKnownAudit(row.action, row.metadata, { user })}`}
                  description={<LocalDateTime value={row.occurredAt} />}
                  facts={[
                    {
                      key: 'type',
                      label: 'Tipo',
                      value: ENTITY_LABELS[type] ?? row.entityType,
                    },
                  ]}
                />
              );
            })}
          </CardGridList>
        )}
      </CardGrid>
      {query.cursor || next ? (
        <nav className={styles.pager} aria-label="Páginas de eventos">
          {query.cursor ? (
            <Button href={auditHref(query.filters, null)} variant="secondary">
              Mais recentes
            </Button>
          ) : null}
          {next ? (
            <Button href={auditHref(query.filters, next)} variant="outline">
              Próximos
            </Button>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({ allow: ['active'], adminOnly: true });
  const query = parseAuditQuery(await searchParams);

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader title="Auditoria" />
        <AuditToolbar filters={query.filters} />
        {query.range ? null : (
          <Alert variant="warning" title="Período inválido">
            Confira as datas De e Até e aplique os filtros de novo.
          </Alert>
        )}
        <PageContent fallback={<ListingSkeleton />}>
          <Events ctx={ctx} query={query} />
        </PageContent>
      </div>
    </div>
  );
}
