import { requirePage } from '@/lib/auth/io/guard';
import { listCategories } from '@/lib/catalog/io/categories';
import { can } from '@/lib/permissions/logic/check';

import styles from '../catalog.module.css';
import { CategoriesList } from './categories-list';

export default async function CategoriesPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const categories = await listCategories(ctx);
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <CategoriesList
          categories={categories}
          canEdit={can(ctx.viewer, 'catalog.edit')}
        />
      </div>
    </div>
  );
}
