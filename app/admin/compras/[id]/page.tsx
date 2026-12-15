import { notFound } from 'next/navigation';

import { FormPage } from '@/components/form-page/form-page';
import { FormSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { formatDay, saoPauloDay } from '@/lib/dates/logic/sao-paulo';
import { can } from '@/lib/permissions/logic/check';
import {
  getPurchase,
  listPurchaseChoices,
} from '@/lib/purchasing/io/purchases';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';
import { purchaseStatusLabel } from '@/lib/purchasing/logic/status';
import { isUuid } from '@/lib/users/logic/rules';

import { PageContent } from '../../page-content';
import { PurchaseDetails } from '../purchase-details';
import { PurchaseForm } from '../purchase-form';

type Purchase = NonNullable<Awaited<ReturnType<typeof getPurchase>>>;

async function Draft({
  ctx,
  purchase,
}: {
  ctx: AuthorizedContext;
  purchase: Purchase;
}) {
  const [suppliers, choices] = await Promise.all([
    listSuppliers(ctx),
    listPurchaseChoices(
      ctx,
      purchase.items.map((item) => item.variantId),
    ),
  ]);
  return (
    <PurchaseForm
      purchase={purchase}
      suppliers={suppliers.map(({ id, name }) => ({ id, name }))}
      choices={choices}
      today={saoPauloDay(new Date())}
    />
  );
}

export default async function PurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.view',
  });
  const { id } = await params;
  const purchase = isUuid(id) ? await getPurchase(ctx, id) : null;
  if (!purchase) notFound();
  const canEdit = can(ctx.viewer, 'purchasing.edit');
  const editable = canEdit && purchase.status === 'draft';

  return (
    <FormPage
      backHref={PURCHASES}
      backLabel="Compras"
      title={purchase.supplier}
      lede={`Compra de ${formatDay(purchase.purchasedOn)} · ${purchaseStatusLabel(purchase.status)}`}
    >
      {editable ? (
        <PageContent fallback={<FormSkeleton />}>
          <Draft key={purchase.id} ctx={ctx} purchase={purchase} />
        </PageContent>
      ) : (
        <PurchaseDetails purchase={purchase} canEdit={canEdit} />
      )}
    </FormPage>
  );
}
