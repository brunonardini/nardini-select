'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Icon } from '@/components/icon/icon';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { PageHeader } from '@/components/page-header/page-header';
import { SelectField } from '@/components/select/select';
import { StatusText } from '@/components/status-text/status-text';
import { Toolbar } from '@/components/toolbar';
import { FiltersAction } from '@/components/toolbar/FiltersAction';
import { OrderByAction } from '@/components/toolbar/OrderByAction';
import { Search } from '@/components/toolbar/Search';
import {
  BALANCE_PAGE_SIZES,
  BALANCE_SORTS,
  balanceCountText,
  balanceHref,
  balancePageSize,
  parseBalanceQuery,
  STOCK_STATES,
  type BalanceItem,
  type BalanceQuery,
} from '@/lib/inventory/logic/balances-query';
import { variantStockHref } from '@/lib/inventory/logic/movements-query';
import { balanceText } from '@/lib/inventory/logic/reasons';

import { MovementDialog } from './movement-dialog';

const ANY = 'todos';

/** The chosen value. Anything the query does not know means no choice. */
function text(data: FormData, name: string): string {
  return String(data.get(name));
}

/** The balance of each variant, with search, filter, order and pages. */
export function BalancesList({
  query,
  result,
  choices,
  canViewCatalog,
}: {
  query: BalanceQuery;
  result: { items: BalanceItem[]; total: number; page: number };
  /** Variants a movement can be made for; null when the person cannot. */
  choices: { value: string; label: string }[] | null;
  canViewCatalog: boolean;
}) {
  const navigation = useNavigation();
  const [search, setSearch] = useState(query.search);
  const [recording, setRecording] = useState(false);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) return;
    const timer = setTimeout(() => {
      // Once per edit: the results bring a new query, which runs this again.
      typed.current = false;
      navigation.replace(balanceHref({ ...query, search, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, query, navigation]);

  const go = (changes: Partial<BalanceQuery>) =>
    navigation.push(balanceHref({ ...query, page: 1, ...changes }));
  const empty = result.total === 0;
  const pristine = empty && !query.stock && !query.search;

  return (
    <>
      <PageHeader
        title="Saldos de estoque"
        action={
          choices ? (
            <Button
              type="button"
              leadingIcon={<Icon name="movement" />}
              onClick={() => setRecording(true)}
            >
              Novo movimento
            </Button>
          ) : undefined
        }
      />
      <Toolbar>
        <Toolbar.Content>
          <Search
            label="Buscar por nome, marca ou SKU"
            value={search}
            onChange={(value) => {
              typed.current = true;
              setSearch(value);
            }}
          />
        </Toolbar.Content>
        <Toolbar.Actions>
          <FiltersAction
            label={query.stock ? 'Filtros (1)' : 'Filtros'}
            title="Filtrar saldos"
            submitLabel="Aplicar filtros"
            clearLabel="Limpar filtros"
            onSubmit={(data) =>
              go({
                stock: parseBalanceQuery({ situacao: text(data, 'situacao') })
                  .stock,
              })
            }
            onClear={() => go({ stock: null })}
          >
            <SelectField
              label="Situação"
              name="situacao"
              defaultValue={query.stock ?? ANY}
              options={[
                { value: ANY, label: 'Todas as situações' },
                ...STOCK_STATES.map((state) => ({ ...state })),
              ]}
            />
          </FiltersAction>
          <OrderByAction
            label="Ordenar"
            title="Ordenar saldos"
            submitLabel="Aplicar ordem"
            onSubmit={(data) => {
              const { sort, direction } = parseBalanceQuery({
                ordem: text(data, 'ordem'),
                direcao: text(data, 'direcao'),
              });
              go({ sort, direction });
            }}
          >
            <SelectField
              label="Ordenar por"
              name="ordem"
              defaultValue={query.sort}
              options={BALANCE_SORTS.map((sort) => ({ ...sort }))}
            />
            <SelectField
              label="Direção"
              name="direcao"
              defaultValue={query.direction}
              options={[
                { value: 'asc', label: 'Crescente' },
                { value: 'desc', label: 'Decrescente' },
              ]}
            />
          </OrderByAction>
        </Toolbar.Actions>
      </Toolbar>
      <p className="sr-only" role="status">
        {balanceCountText(result.total)}
      </p>
      <CardGrid
        pagination={{
          page: result.page,
          pageSize: query.pageSize,
          pageSizes: BALANCE_PAGE_SIZES,
          total: result.total,
          onPage: (page) => navigation.push(balanceHref({ ...query, page })),
          onPageSize: (size) => go({ pageSize: balancePageSize(size) }),
        }}
      >
        {pristine ? (
          <EmptyState description="Cada variante do catálogo aparece aqui com o seu saldo.">
            {canViewCatalog ? (
              <Button href="/admin/catalogo" variant="outline">
                Abrir o catálogo
              </Button>
            ) : null}
          </EmptyState>
        ) : empty ? (
          <EmptySearch>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                typed.current = false;
                setSearch('');
                go({ search: '', stock: null });
              }}
            >
              Limpar busca e filtros
            </Button>
          </EmptySearch>
        ) : (
          <CardGridList>
            {result.items.map((item) => (
              <Card
                key={item.id}
                title={item.title}
                href={variantStockHref(item.id)}
                description={item.sku ? `SKU ${item.sku}` : 'Sem SKU'}
                facts={[
                  {
                    key: 'state',
                    label: 'Estado',
                    value: <StatusText state={item.state} />,
                  },
                  {
                    key: 'balance',
                    label: 'Saldo',
                    value: <strong>{balanceText(item.balance)}</strong>,
                  },
                ]}
              />
            ))}
          </CardGridList>
        )}
      </CardGrid>
      {recording && choices ? (
        <MovementDialog choices={choices} onClose={() => setRecording(false)} />
      ) : null}
    </>
  );
}
