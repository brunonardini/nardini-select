import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { UserCard as ListedUser } from '@/lib/users/logic/list-query';

import { UserCard } from './user-card';

vi.mock('./actions', () => ({
  disableListedAccount: vi.fn(),
  enableListedAccount: vi.fn(),
  removeListedAccount: vi.fn(),
  anonymizeListedAccount: vi.fn(),
}));

vi.mock('@/components/confirm-dialog/confirm-dialog', () => ({
  ConfirmDialog: ({
    title,
    onOpenChange,
  }: {
    title: string;
    onOpenChange?: (open: boolean) => void;
  }) => (
    <div role="dialog" aria-label={title}>
      <button type="button" onClick={() => onOpenChange?.(true)}>
        Keep open
      </button>
      <button type="button" onClick={() => onOpenChange?.(false)}>
        Dismiss
      </button>
    </div>
  ),
}));

const person: ListedUser = {
  id: 'u1',
  name: 'Pessoa 1',
  email: 'pessoa1@exemplo.com',
  roleName: 'Estoque',
  state: 'Ativo',
  lastLoginAt: '2026-11-20T12:00:00.000Z',
  photo: false,
  fullName: 'Pessoa 1',
  canDisable: true,
  canEnable: false,
  canRemove: false,
  canAnonymize: false,
};

describe('UserCard confirmation', () => {
  it('stays open when the dialog reports itself open and closes on dismiss', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ul>
          <UserCard user={person} onChanged={vi.fn()} />
        </ul>
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Ações de Pessoa 1' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Desabilitar usuário' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep open' }));
    expect(
      screen.getByRole('dialog', { name: 'Desabilitar usuário' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
