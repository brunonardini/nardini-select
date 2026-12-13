import { requirePage } from '@/lib/auth/io/guard';
import { can } from '@/lib/permissions/logic/check';
import { listSuppliers } from '@/lib/purchasing/io/suppliers';

import styles from '../../estoque/stock.module.css';
import { SuppliersList } from './suppliers-list';

export default async function SuppliersPage() {
  const ctx = await requirePage({
    allow: ['active'],
    permission: 'purchasing.view',
  });
  const suppliers = await listSuppliers(ctx);
  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <SuppliersList
          suppliers={suppliers}
          canEdit={can(ctx.viewer, 'purchasing.edit')}
        />
      </div>
    </div>
  );
}
