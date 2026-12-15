import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { can } from '@/lib/permissions/logic/check';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';

import styles from '../../estoque/stock.module.css';
import { PageContent } from '../../page-content';
import { SuppliersList } from './suppliers-list';

async function Suppliers({
  ctx,
  canEdit,
}: {
  ctx: AuthorizedContext;
  canEdit: boolean;
}) {
  return (
    <SuppliersList suppliers={await listSuppliers(ctx)} canEdit={canEdit} />
  );
}

export default async function SuppliersPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.view',
  });
  const canEdit = can(ctx.viewer, 'purchasing.edit');
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageContent
          fallback={
            <>
              <PageHeader
                title="Fornecedores"
                action={
                  canEdit ? (
                    <Button disabled leadingIcon={<Icon name="supplier" />}>
                      Novo fornecedor
                    </Button>
                  ) : undefined
                }
              />
              <ListingSkeleton />
            </>
          }
        >
          <Suppliers ctx={ctx} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
