import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';

import { saveNewRole } from '../actions';
import { RoleForm } from '../role-form';

export default async function NewRolePage() {
  await requirePage({ allow: ['active'], adminOnly: true });
  return (
    <FormPage
      backHref="/admin/papeis"
      backLabel="Papéis"
      title="Novo papel"
      lede="Dê um nome ao novo papel e escolha o que ele pode fazer."
    >
      <RoleForm action={saveNewRole} />
    </FormPage>
  );
}
