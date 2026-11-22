'use client';

import { useState } from 'react';

import { Avatar } from '@/components/avatar/avatar';
import { Card } from '@/components/card/card';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import type { UserCard as ListedUser } from '@/lib/users/logic/list-query';
import type { MutationResult } from '@/lib/users/logic/rules';

import { disableListedAccount } from './actions';

const DISABLED = {
  variant: 'success',
  title: 'Usuário desabilitado',
  description: 'O acesso foi encerrado em todos os aparelhos.',
} as const;

const DISABLE_FAILED = {
  variant: 'danger',
  title: 'Não foi possível desabilitar',
  description: 'Tente novamente.',
} as const;

export function UserCard({
  user,
  onDisabled,
}: {
  user: ListedUser;
  onDisabled: () => void;
}) {
  const [disableOpen, setDisableOpen] = useState(false);
  const notice = useNotice();

  async function confirmDisable(formData: FormData) {
    let result: MutationResult;
    try {
      result = await disableListedAccount(formData);
    } catch {
      setDisableOpen(false);
      notice(DISABLE_FAILED);
      return;
    }
    setDisableOpen(false);
    if (!result.ok) {
      notice({ ...DISABLE_FAILED, description: result.message });
      return;
    }
    notice(DISABLED);
    onDisabled();
  }

  return (
    <Card
      title={user.name}
      href={`/admin/usuarios/${user.id}`}
      leading={
        <Avatar
          name={user.email ? user.name : null}
          src={user.photo ? `/admin/api/avatar/${user.id}` : null}
        />
      }
      description={user.email}
      facts={[
        {
          key: 'role',
          label: user.roleName ?? 'Sem papel',
          value: <StatusText state={user.state} />,
        },
        {
          key: 'access',
          label: 'Último acesso',
          value: user.lastLoginAt ? (
            <LocalDateTime value={user.lastLoginAt} />
          ) : (
            'Sem registro'
          ),
        },
      ]}
      actions={[
        {
          key: 'disable',
          label: 'Desabilitar',
          icon: 'lock',
          disabled: !user.canDisable,
          onClick: () => setDisableOpen(true),
        },
      ]}
    >
      {user.canDisable ? (
        <ConfirmDialog
          open={disableOpen}
          onOpenChange={setDisableOpen}
          label="Desabilitar"
          title="Desabilitar usuário"
          description="A pessoa perde o acesso na hora, em todos os aparelhos."
          confirmLabel="Desabilitar"
          fields={{ id: user.id }}
          action={confirmDisable}
        />
      ) : null}
    </Card>
  );
}
