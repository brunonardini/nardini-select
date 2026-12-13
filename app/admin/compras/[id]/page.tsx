import { notFound } from 'next/navigation';

import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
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

import { PurchaseDetails } from '../purchase-details';
import { PurchaseForm } from '../purchase-form';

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
  const [suppliers, choices] = editable
    ? await Promise.all([
        listSuppliers(ctx),
        listPurchaseChoices(
          ctx,
          purchase.items.map((item) => item.variantId),
        ),
      ])
    : [[], []];

  return (
    <FormPage
      backHref={PURCHASES}
      backLabel="Compras"
      title={purchase.supplier}
      lede={`Compra de ${formatDay(purchase.purchasedOn)} · ${purchaseStatusLabel(purchase.status)}`}
    >
      {editable ? (
        <PurchaseForm
          key={purchase.id}
          purchase={purchase}
          suppliers={suppliers.map(({ id: supplierId, name }) => ({
            id: supplierId,
            name,
          }))}
          choices={choices}
          today={saoPauloDay(new Date())}
        />
      ) : (
        <PurchaseDetails purchase={purchase} canEdit={canEdit} />
      )}
    </FormPage>
  );
}
