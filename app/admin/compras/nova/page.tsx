import { FormPage } from '@/components/form-page/form-page';
import { FormSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { saoPauloDay } from '@/lib/dates/logic/sao-paulo';
import { listPurchaseChoices } from '@/lib/purchasing/io/purchases';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';
import { PURCHASES } from '@/lib/purchasing/logic/list-query';

import { PageContent } from '../../page-content';
import { PurchaseForm } from '../purchase-form';

async function NewPurchase({ ctx }: { ctx: AuthorizedContext }) {
  const [suppliers, choices] = await Promise.all([
    listSuppliers(ctx),
    listPurchaseChoices(ctx, []),
  ]);
  return (
    <PurchaseForm
      purchase={null}
      suppliers={suppliers.map(({ id, name }) => ({ id, name }))}
      choices={choices}
      today={saoPauloDay(new Date())}
    />
  );
}

export default async function NewPurchasePage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.edit',
  });
  return (
    <FormPage
      backHref={PURCHASES}
      backLabel="Compras"
      title="Nova compra"
      lede="Fica como rascunho até a mercadoria chegar. O estoque só muda quando a compra é recebida."
    >
      <PageContent fallback={<FormSkeleton />}>
        <NewPurchase ctx={ctx} />
      </PageContent>
    </FormPage>
  );
}
