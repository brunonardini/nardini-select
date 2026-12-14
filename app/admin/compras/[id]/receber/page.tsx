import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/button/button';
import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { getPurchase } from '@/lib/purchasing/io/purchases';
import { purchaseHref, PURCHASES } from '@/lib/purchasing/logic/list-query';
import { isUuid } from '@/lib/users/logic/rules';

import { PurchaseIdentification } from '../../purchase-identification';
import { ReceiptCheck } from './receipt-check';

export default async function ReceivePurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.edit',
  });
  const { id } = await params;
  const purchase = isUuid(id) ? await getPurchase(ctx, id) : null;
  if (!purchase) notFound();
  // Only a draft can be received; its page shows what happened to it.
  if (purchase.status !== 'draft') redirect(purchaseHref(purchase.id));

  return (
    <FormPage
      backHref={PURCHASES}
      backLabel="Compras"
      title="Conferência de recebimento"
      lede="Marque cada item que chegou. Se algo estiver diferente, altere o rascunho antes de receber."
      action={
        <Button href={purchaseHref(purchase.id)} variant="secondary">
          Alterar rascunho
        </Button>
      }
    >
      <PurchaseIdentification purchase={purchase} />
      <ReceiptCheck
        key={`${purchase.id}:${purchase.version}`}
        purchase={purchase}
      />
    </FormPage>
  );
}
