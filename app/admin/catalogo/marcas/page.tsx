import { requirePage } from '@/lib/auth/io/guard';
import { listBrands } from '@/lib/catalog/io/brands';
import { can } from '@/lib/permissions/logic/check';

import styles from '../catalog.module.css';
import { BrandsList } from './brands-list';

export default async function BrandsPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'catalog.view',
  });
  const brands = await listBrands(ctx);
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <BrandsList brands={brands} canEdit={can(ctx.viewer, 'catalog.edit')} />
      </div>
    </div>
  );
}
