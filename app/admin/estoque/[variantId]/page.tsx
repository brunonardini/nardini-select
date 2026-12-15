import { notFound } from 'next/navigation';

import { Button } from '@/components/button/button';
import { EmptySearch } from '@/components/empty-search/empty-search';
import { EmptyState } from '@/components/empty-state/empty-state';
import { FormSection } from '@/components/form-grid/form-grid';
import { FormPage } from '@/components/form-page/form-page';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { getVariantStock } from '@/lib/inventory/io/balances';
import { listMovements } from '@/lib/inventory/io/movements';
import { variantState } from '@/lib/inventory/logic/balances-query';
import {
  NO_FILTERS,
  parseMovementCursor,
  variantStockHref,
} from '@/lib/inventory/logic/movements-query';
import { can } from '@/lib/permissions/logic/check';
import { isUuid } from '@/lib/users/logic/rules';

import { PageContent } from '../../page-content';
import { MovementsList } from '../movements-list';
import { VariantBalance } from './variant-balance';

async function VariantMovements({
  ctx,
  variantId,
  cursor,
  canEdit,
}: {
  ctx: AuthorizedContext;
  variantId: string;
  cursor: ReturnType<typeof parseMovementCursor>;
  canEdit: boolean;
}) {
  const { items, next } = await listMovements(ctx, {
    filters: { ...NO_FILTERS, variantId },
    range: { from: null, to: null },
    cursor,
  });
  return (
    <MovementsList
      items={items}
      canEdit={canEdit}
      firstHref={cursor ? variantStockHref(variantId) : null}
      nextHref={next ? variantStockHref(variantId, next) : null}
      empty={
        cursor ? (
          <EmptySearch
            title="Nenhum registro nesta página."
            description="Volte à primeira página para continuar."
          >
            <Button href={variantStockHref(variantId)} variant="outline">
              Voltar à primeira página
            </Button>
          </EmptySearch>
        ) : (
          <EmptyState description="As entradas e saídas desta variante vão aparecer aqui." />
        )
      }
    />
  );
}

export default async function VariantStockPage({
  params,
  searchParams,
}: {
  params: Promise<{ variantId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'inventory.view',
  });
  const { variantId } = await params;
  const stock = isUuid(variantId)
    ? await getVariantStock(ctx, variantId)
    : null;
  if (!stock) notFound();
  const { variant, balance } = stock;
  const cursor = parseMovementCursor(await searchParams);
  const canEdit = can(ctx.viewer, 'inventory.edit');

  return (
    <FormPage
      backHref="/admin/estoque"
      backLabel="Saldos"
      title={variant.title}
      lede={`${variant.sku ? `SKU ${variant.sku}` : 'Sem SKU'} · ${variantState(variant)}`}
    >
      <FormSection title="Saldo">
        <VariantBalance
          variant={{ id: variant.id, title: variant.title }}
          balance={balance}
          canEdit={canEdit}
        />
      </FormSection>
      <FormSection title="Movimentos">
        <PageContent fallback={<ListingSkeleton />}>
          <VariantMovements
            ctx={ctx}
            variantId={variant.id}
            cursor={cursor}
            canEdit={canEdit}
          />
        </PageContent>
      </FormSection>
    </FormPage>
  );
}
