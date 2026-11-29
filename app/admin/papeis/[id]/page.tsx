import { notFound } from 'next/navigation';

import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { getRole } from '@/lib/roles/io/roles';
import { canRenameRole, ROLE_SYSTEM_MESSAGE } from '@/lib/roles/logic/rules';

import { saveRoleName } from '../actions';
import { RoleForm } from '../role-form';

export default async function RolePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePage({ allow: ['active'], adminOnly: true });
  const { id } = await params;
  const role = await getRole(ctx, id);
  if (!role) notFound();

  return (
    <FormPage
      backHref="/admin/papeis"
      backLabel="Papéis"
      title={role.name}
      lede="Edite os dados do papel."
    >
      <RoleForm
        action={saveRoleName}
        role={{ id: role.id, name: role.name, userCount: role.userCount }}
        blocked={canRenameRole(role) ? null : ROLE_SYSTEM_MESSAGE}
      />
    </FormPage>
  );
}
