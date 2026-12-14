import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../../page-content';
import styles from '../catalog.module.css';
import { BrandsList } from './brands-list';

async function Brands({
  ctx,
  canEdit,
}: {
  ctx: AuthorizedContext;
  canEdit: boolean;
}) {
  return <BrandsList brands={await listBrands(ctx)} canEdit={canEdit} />;
}

export default async function BrandsPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const canEdit = can(ctx.viewer, 'catalog.edit');
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageContent
          fallback={
            <>
              <PageHeader
                title="Marcas"
                action={
                  canEdit ? (
                    <Button disabled leadingIcon={<Icon name="brand" />}>
                      Nova marca
                    </Button>
                  ) : undefined
                }
              />
              <ListingSkeleton />
            </>
          }
        >
          <Brands ctx={ctx} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
