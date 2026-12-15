import { Button } from '@/components/button/button';
import { Icon } from '@/components/icon/icon';
import { PageHeader } from '@/components/page-header/page-header';
import { ListingSkeleton } from '@/components/page-skeleton/page-skeleton';
import { requirePage, type AuthorizedContext } from '@/lib/auth/io/guard';
import { listRoles } from '@/lib/roles/io/roles';
import { canDeleteRole } from '@/lib/roles/logic/rules';

import { PageContent } from '../page-content';
import { RolesList } from './roles-list';
import styles from './roles.module.css';

async function Roles({ ctx }: { ctx: AuthorizedContext }) {
  const roles = await listRoles(ctx);
  return (
    <RolesList
      roles={roles.map((role) => ({
        id: role.id,
        name: role.name,
        userCount: role.userCount,
        isSystem: role.isSystem,
        canDelete: canDeleteRole(role),
      }))}
    />
  );
}

export default async function RolesPage() {
  const ctx = await requirePage({ allow: ['active'], adminOnly: true });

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
        <PageContent fallback={<ListingSkeleton />}>
          <Roles ctx={ctx} />
        </PageContent>
      </div>
    </div>
  );
}
