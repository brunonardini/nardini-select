'use client';

import { useState } from 'react';

import { Avatar } from '@/components/avatar/avatar';
import { Card, type CardAction } from '@/components/card/card';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { LocalDateTime } from '@/components/local-date-time/local-date-time';
import { StatusText } from '@/components/status-text/status-text';
import { useNotice } from '@/components/toast/toast';
import type { UserCard as ListedUser } from '@/lib/users/logic/list-query';
import type { MutationResult } from '@/lib/users/logic/rules';

import {
  anonymizeListedAccount,
  disableListedAccount,
  enableListedAccount,
  removeListedAccount,
} from './actions';

type Pending = 'disable' | 'enable' | 'remove' | 'anonymize';

const operations = {
  disable: {
    run: disableListedAccount,
    title: 'Desabilitar usuário',
    description: 'A pessoa perde o acesso na hora, em todos os aparelhos.',
    confirmLabel: 'Desabilitar',
    success: {
      variant: 'success',
      title: 'Usuário desabilitado',
      description: 'O acesso foi encerrado em todos os aparelhos.',
    },
    failure: 'Não foi possível desabilitar',
  },
  enable: {
    run: enableListedAccount,
    title: 'Habilitar usuário',
    description: 'A pessoa volta a poder entrar com a conta Google.',
    confirmLabel: 'Habilitar',
    success: {
      variant: 'success',
      title: 'Usuário habilitado',
      description: 'A pessoa volta a poder entrar com a conta Google.',
    },
    failure: 'Não foi possível habilitar',
  },
  remove: {
    run: removeListedAccount,
    title: 'Excluir usuário',
    description: 'A conta é apagada. Esta ação não pode ser desfeita.',
    confirmLabel: 'Excluir usuário definitivamente',
    success: {
      variant: 'success',
      title: 'Usuário excluído',
      description: 'A conta foi apagada.',
    },
    failure: 'Não foi possível excluir',
  },
  anonymize: {
    run: anonymizeListedAccount,
    title: 'Anonimizar usuário',
    description:
      'O nome, o e-mail e a foto são apagados. Esta ação não pode ser desfeita.',
    confirmLabel: 'Anonimizar',
    success: {
      variant: 'success',
      title: 'Usuário anonimizado',
      description: 'O nome, o e-mail e a foto foram apagados.',
    },
    failure: 'Não foi possível anonimizar',
  },
} as const;

export function UserCard({
  user,
  onChanged,
}: {
  user: ListedUser;
  onChanged: () => void;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const fullName = user.fullName;
  const anonymizePhrase = fullName ?? undefined;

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
      actions={accountActions(user, setPending)}
    >
      {pending && (pending !== 'anonymize' || fullName) ? (
        <AccountConfirmation
          userId={user.id}
          kind={pending}
          anonymizePhrase={anonymizePhrase}
          onDismiss={() => setPending(null)}
          onChanged={onChanged}
        />
      ) : null}
    </Card>
  );
}

function AccountConfirmation({
  userId,
  kind,
  anonymizePhrase,
  onDismiss,
  onChanged,
}: {
  userId: string;
  kind: Pending;
  anonymizePhrase: string | undefined;
  onDismiss: () => void;
  onChanged: () => void;
}) {
  const notice = useNotice();
  const operation = operations[kind];

  async function confirm(formData: FormData) {
    let result: MutationResult;
    try {
      result = await operation.run(formData);
    } catch {
      onDismiss();
      notice({
        variant: 'danger',
        title: operation.failure,
        description: 'Tente novamente.',
      });
      return;
    }
    onDismiss();
    if (!result.ok) {
      notice({
        variant: 'danger',
        title: operation.failure,
        description: result.message,
      });
      return;
    }
    notice(operation.success);
    onChanged();
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
      label={operation.confirmLabel}
      title={operation.title}
      description={operation.description}
      confirmLabel={operation.confirmLabel}
      intent={kind === 'remove' ? 'delete' : undefined}
      expectedText={kind === 'anonymize' ? anonymizePhrase : undefined}
      fields={{ id: userId }}
      action={confirm}
    />
  );
}

function accountActions(
  user: ListedUser,
  open: (action: Pending) => void,
): CardAction[] {
  if (user.state === 'Anonimizado') return [];
  if (user.state === 'Desabilitado') {
    const actions: CardAction[] = [];
    if (user.canEnable) {
      actions.push({
        key: 'enable',
        label: 'Habilitar',
        icon: 'check',
        onClick: () => open('enable'),
      });
    }
    if (user.canRemove) {
      actions.push({
        key: 'remove',
        label: 'Excluir',
        icon: 'trash',
        onClick: () => open('remove'),
      });
    }
    if (user.canAnonymize && user.fullName) {
      actions.push({
        key: 'anonymize',
        label: 'Anonimizar',
        icon: 'visibility-off',
        onClick: () => open('anonymize'),
      });
    }
    return actions;
  }
  return [
    {
      key: 'disable',
      label: 'Desabilitar',
      icon: 'lock',
      disabled: !user.canDisable,
      onClick: () => open('disable'),
    },
  ];
}
