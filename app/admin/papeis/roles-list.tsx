'use client';

import { useState } from 'react';

import { Card } from '@/components/card/card';
import { CardGrid, CardGridList } from '@/components/card-grid/card-grid';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { useNavigation } from '@/components/navigation-progress/navigation-progress';
import { useNotice } from '@/components/toast/toast';
import { roleUserCountText } from '@/lib/roles/logic/rules';
import type { MutationResult } from '@/lib/users/logic/rules';

import { removeListedRole } from './actions';

type ListedRole = {
  id: string;
  name: string;
  userCount: number;
  isSystem: boolean;
  canDelete: boolean;
};

const FAILURE = 'Não foi possível excluir';

/** Role cards. Each card opens the role; its menu deletes unused roles. */
export function RolesList({ roles }: { roles: ListedRole[] }) {
  return (
    <CardGrid>
      <CardGridList>
        {roles.map((role) => (
          <RoleCard key={role.id} role={role} />
        ))}
      </CardGridList>
    </CardGrid>
  );
}

function RoleCard({ role }: { role: ListedRole }) {
  const [deleting, setDeleting] = useState(false);
  const navigation = useNavigation();
  const notice = useNotice();

  async function confirm(formData: FormData) {
    let result: MutationResult;
    try {
      result = await removeListedRole(formData);
    } catch {
      setDeleting(false);
      notice({
        variant: 'danger',
        title: FAILURE,
        description: 'Tente novamente.',
      });
      return;
    }
    setDeleting(false);
    if (!result.ok) {
      notice({
        variant: 'danger',
        title: FAILURE,
        description: result.message,
      });
      return;
    }
    notice({
      variant: 'success',
      title: 'Papel excluído',
      description: `O papel ${role.name} foi apagado.`,
    });
    navigation.refresh();
  }

  return (
    <Card
      title={role.name}
      href={`/admin/papeis/${role.id}`}
      description={role.isSystem ? 'Papel do sistema' : undefined}
      facts={[
        {
          key: 'users',
          label: 'Usuários',
          value: roleUserCountText(role.userCount),
        },
      ]}
      actions={
        role.isSystem
          ? []
          : [
              {
                key: 'delete',
                label: 'Excluir',
                icon: 'trash',
                disabled: !role.canDelete,
                onClick: () => setDeleting(true),
              },
            ]
      }
    >
      {deleting ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            setDeleting(open);
          }}
          intent="delete"
          label="Excluir papel definitivamente"
          title="Excluir papel"
          description="O papel é apagado. Esta ação não pode ser desfeita."
          confirmLabel="Excluir papel definitivamente"
          fields={{ id: role.id }}
          action={confirm}
        />
      ) : null}
    </Card>
  );
}
