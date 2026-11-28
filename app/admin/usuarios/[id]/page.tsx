import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Icon } from '@/components/icon/icon';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { StatusText } from '@/components/status-text/status-text';
import { requirePage } from '@/lib/auth/io/guard';
import { listRoles } from '@/lib/roles/io/roles';
import {
  countActiveAdmins,
  getUser,
  viewerChangeRefusal,
} from '@/lib/users/io/users';

import { saveUser } from '../actions';
import styles from './edit.module.css';
import { UserForm } from './user-form';

export default async function UserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePage({ allow: ['active'], adminOnly: true });
  const { id } = await params;
  const user = await getUser(ctx, id);
  if (!user) notFound();
  const [roles, admins] = await Promise.all([
    listRoles(ctx),
    countActiveAdmins(ctx),
  ]);
  const name = user.displayName ?? user.fullName ?? 'Usuário removido';

  return (
    <div className={styles.page}>
      <div className={styles.body}>
        <Link className={styles.back} href="/admin/usuarios">
          <Icon name="left" />
          Usuários
        </Link>
        <h1 className={styles.title}>{name}</h1>
        <p className={styles.lede}>Edite os dados do usuário.</p>
        <UserForm
          action={saveUser}
          user={{
            id: user.id,
            name,
            fullName: user.fullName,
            displayName: user.displayName,
            email: user.email,
            roleId: user.roleId,
          }}
          roles={roles.map((role) => ({ id: role.id, name: role.name }))}
          blocked={{
            fullName: viewerChangeRefusal(
              ctx.viewer.id,
              user,
              { kind: 'update_full_name' },
              admins,
            ),
            role: viewerChangeRefusal(
              ctx.viewer.id,
              user,
              { kind: 'change_role', roleId: null },
              admins,
            ),
          }}
          status={<StatusText state={user.state} />}
          dates={{
            invitedAt: <LocalDateTime value={user.invitedAt} />,
            registeredAt: user.registeredAt ? (
              <LocalDateTime value={user.registeredAt} />
            ) : null,
            lastLoginAt: user.lastLoginAt ? (
              <LocalDateTime value={user.lastLoginAt} />
            ) : null,
          }}
        />
      </div>
    </div>
  );
}
