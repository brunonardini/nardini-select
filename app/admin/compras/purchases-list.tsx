'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/button/button';
import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { SelectField } from '@/components/select/select';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import { Toolbar } from '@/components/toolbar';
import { FiltersAction } from '@/components/toolbar/FiltersAction';
import { OrderByAction } from '@/components/toolbar/OrderByAction';
import { formatPrice } from '@/lib/catalog/logic/numbers';
import { formatDay } from '@/lib/dates/logic/sao-paulo';
import type { PurchaseItem } from '@/lib/purchasing/io/purchases';
import {
  parsePurchaseQuery,
  PURCHASE_PAGE_SIZES,
  PURCHASE_STATUS_SLUGS,
  purchaseFilterCount,
  purchaseHref,
  purchasePageSize,
  PURCHASES,
  purchaseResultText,
  purchasesHref,
  type PurchaseQuery,
} from '@/lib/purchasing/logic/list-query';
import { purchaseStatusLabel } from '@/lib/purchasing/logic/status';
import { receiveWarning } from '@/lib/purchasing/logic/stock';
import { itemCountText } from '@/lib/purchasing/logic/totals';

import {
  deletePurchaseAction,
  duplicatePurchaseAction,
  receivePurchaseAction,
} from './actions';

const ANY = 'todos';

/** The chosen value. Anything the query does not know means no choice. */
function text(data: FormData, name: string): string {
  return String(data.get(name));
}

/** Purchase cards with filters, order and pages in the address bar. */
export function PurchasesList({
  query,
  result,
  suppliers,
  canEdit,
}: {
  query: PurchaseQuery;
  result: { items: PurchaseItem[]; total: number; page: number };
  suppliers: { id: string; name: string }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const go = (changes: Partial<PurchaseQuery>) =>
    router.push(purchasesHref({ ...query, page: 1, ...changes }));
  const filters = purchaseFilterCount(query);
  const clear = () => go({ supplierId: null, status: null });

  return (
    <>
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
      <Toolbar>
        <Toolbar.Content>
          <p className="sr-only" role="status">
            {purchaseResultText(result.total)}
          </p>
        </Toolbar.Content>
        <Toolbar.Actions>
          <FiltersAction
            label={filters ? `Filtros (${filters})` : 'Filtros'}
            title="Filtrar compras"
            submitLabel="Aplicar filtros"
            clearLabel="Limpar filtros"
            onSubmit={(data) => {
              const { supplierId, status } = parsePurchaseQuery({
                fornecedor: text(data, 'fornecedor'),
                estado: text(data, 'estado'),
              });
              go({ supplierId, status });
            }}
            onClear={clear}
          >
            <SelectField
              label="Fornecedor"
              name="fornecedor"
              defaultValue={query.supplierId ?? ANY}
              options={[
                { value: ANY, label: 'Todos os fornecedores' },
                ...suppliers.map(({ id, name }) => ({
                  value: id,
                  label: name,
                })),
              ]}
            />
            <SelectField
              label="Estado"
              name="estado"
              defaultValue={query.status ?? ANY}
              options={[
                { value: ANY, label: 'Todos os estados' },
                ...Object.entries(PURCHASE_STATUS_SLUGS).map(
                  ([value, status]) => ({
                    value,
                    label: purchaseStatusLabel(status),
                  }),
                ),
              ]}
            />
          </FiltersAction>
          <OrderByAction
            label="Ordenar"
            title="Ordenar compras"
            submitLabel="Aplicar ordem"
            onSubmit={(data) =>
              go({
                direction: parsePurchaseQuery({
                  direcao: text(data, 'direcao'),
                }).direction,
              })
            }
          >
            <SelectField
              label="Data da compra"
              name="direcao"
              defaultValue={query.direction}
              options={[
                { value: 'desc', label: 'Mais recentes primeiro' },
                { value: 'asc', label: 'Mais antigas primeiro' },
              ]}
            />
          </OrderByAction>
        </Toolbar.Actions>
      </Toolbar>
      <CardGrid
        pagination={{
          page: result.page,
          pageSize: query.pageSize,
          pageSizes: PURCHASE_PAGE_SIZES,
          total: result.total,
          onPage: (page) => router.push(purchasesHref({ ...query, page })),
          onPageSize: (size) => go({ pageSize: purchasePageSize(size) }),
        }}
      >
        {result.total > 0 ? (
          <CardGridList>
            {result.items.map((purchase) => (
              <PurchaseCard
                key={purchase.id}
                purchase={purchase}
                canEdit={canEdit}
              />
            ))}
          </CardGridList>
        ) : filters > 0 ? (
          <EmptySearch description="Não encontramos compras para estes filtros.">
            <Button type="button" variant="outline" onClick={clear}>
              Limpar filtros
            </Button>
          </EmptySearch>
        ) : (
          <EmptyState description="As compras cadastradas vão aparecer aqui." />
        )}
      </CardGrid>
    </>
  );
}

type Command = 'receive' | 'duplicate' | 'delete';

function PurchaseCard({
  purchase,
  canEdit,
}: {
  purchase: PurchaseItem;
  canEdit: boolean;
}) {
  const router = useRouter();
  const notice = useNotice();
  const [confirming, setConfirming] = useState<Command | null>(null);
  const draft = purchase.status === 'draft';
  const target = { id: purchase.id, version: purchase.version };
  const when = `A compra de ${formatDay(purchase.purchasedOn)} de ${purchase.supplier}`;

  const commands = {
    receive: {
      label: 'Receber compra',
      description: receiveWarning(purchase.units, purchase.itemCount),
      run: () => receivePurchaseAction(target),
      done: {
        title: 'Compra recebida',
        description: 'O estoque foi atualizado.',
      },
      failed: 'Não foi possível receber',
    },
    duplicate: {
      label: 'Duplicar compra',
      description:
        'Cria um rascunho com o mesmo fornecedor, itens, custos, frete e desconto, com a data de hoje e sem número do documento nem observação.',
      run: async () => {
        const result = await duplicatePurchaseAction(purchase.id);
        if (result.ok) router.push(purchaseHref(result.id));
        return result;
      },
      done: {
        title: 'Compra duplicada',
        description: 'A cópia é um rascunho com a data de hoje.',
      },
      failed: 'Não foi possível duplicar',
    },
    delete: {
      label: 'Excluir rascunho',
      description: `${when} é apagada. Esta ação não pode ser desfeita.`,
      run: () => deletePurchaseAction(target),
      done: { title: 'Rascunho excluído', description: `${when} foi apagada.` },
      failed: 'Não foi possível excluir',
    },
  } satisfies Record<Command, unknown>;

  async function run(command: Command) {
    const { run: send, done, failed } = commands[command];
    const failure = { variant: 'danger' as const, title: failed };
    try {
      const result = await send();
      if (!result.ok) {
        notice({
          ...failure,
          description: Object.values(result.errors)[0] ?? 'Tente novamente.',
        });
      } else {
        notice({ variant: 'success', ...done });
        if (command === 'duplicate') return;
      }
      router.refresh();
    } catch {
      notice({ ...failure, description: 'Tente novamente.' });
    }
  }

  return (
    <Card
      title={purchase.supplier}
      href={purchaseHref(purchase.id)}
      description={`Compra de ${formatDay(purchase.purchasedOn)}`}
      facts={[
        {
          key: 'status',
          label: 'Estado',
          value: <StatusText state={purchaseStatusLabel(purchase.status)} />,
        },
        {
          key: 'items',
          label: 'Itens',
          value: itemCountText(purchase.itemCount),
        },
        {
          key: 'total',
          label: 'Total',
          value: <strong>{formatPrice(purchase.totalCents)}</strong>,
        },
      ]}
      actions={
        canEdit
          ? [
              ...(draft
                ? [
                    {
                      key: 'receive',
                      label: commands.receive.label,
                      icon: 'check' as const,
                      onClick: () => setConfirming('receive'),
                    },
                  ]
                : []),
              {
                key: 'duplicate',
                label: commands.duplicate.label,
                icon: 'copy',
                onClick: () => setConfirming('duplicate'),
              },
              ...(draft
                ? [
                    {
                      key: 'delete',
                      label: commands.delete.label,
                      icon: 'trash' as const,
                      onClick: () => setConfirming('delete'),
                    },
                  ]
                : []),
            ]
          : []
      }
    >
      {confirming ? (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(null)}
          intent={confirming === 'delete' ? 'delete' : undefined}
          label={commands[confirming].label}
          title={commands[confirming].label}
          description={commands[confirming].description}
          confirmLabel={commands[confirming].label}
          fields={{}}
          action={async () => {
            setConfirming(null);
            await run(confirming);
          }}
        />
      ) : null}
    </Card>
  );
}
