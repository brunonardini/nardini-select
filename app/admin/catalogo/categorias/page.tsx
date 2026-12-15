import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listCategories } from '@/lib/catalog/io/categories';
import { can } from '@/lib/permissions/logic/check';

import { PageContent } from '../../page-content';
import styles from '../catalog.module.css';
import { CategoriesHeading, CategoriesList } from './categories-list';

async function Categories({
  ctx,
  canEdit,
}: {
  ctx: AuthorizedContext;
  canEdit: boolean;
}) {
  return (
    <CategoriesList categories={await listCategories(ctx)} canEdit={canEdit} />
  );
}

export default async function CategoriesPage() {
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
              <CategoriesHeading
                action={
                  canEdit ? (
                    <Button disabled leadingIcon={<Icon name="category" />}>
                      Nova categoria
                    </Button>
                  ) : undefined
                }
              />
              <ListingSkeleton layout="rows" />
            </>
          }
        >
          <Categories ctx={ctx} canEdit={canEdit} />
        </PageContent>
      </div>
    </div>
  );
}
