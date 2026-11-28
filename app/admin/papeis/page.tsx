import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { requirePage } from '@/lib/auth/io/guard';
import { listRoles } from '@/lib/roles/io/roles';
import { canDeleteRole } from '@/lib/roles/logic/rules';

import { RolesList } from './roles-list';
import styles from './roles.module.css';

export default async function RolesPage() {
  const ctx = await requirePage({ allow: ['active'], adminOnly: true });
  const roles = await listRoles(ctx);

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <PageHeader
          title="Papéis"
          action={
            <Button
              href="/admin/papeis/novo"
              leadingIcon={<Icon name="roles" />}
            >
              Novo papel
            </Button>
          }
        />
        <RolesList
          roles={roles.map((role) => ({
            id: role.id,
            name: role.name,
            userCount: role.userCount,
            isSystem: role.isSystem,
            canDelete: canDeleteRole(role),
          }))}
        />
      </div>
    </div>
  );
}
