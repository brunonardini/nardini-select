import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { UserActions } from './user-actions';

vi.mock('./actions', () => ({
  saveFullName: vi.fn(),
  saveRole: vi.fn(),
  disableAccount: vi.fn(),
  enableAccount: vi.fn(),
  removeAccount: vi.fn(),
  anonymizeAccount: vi.fn(),
}));

const user = {
  id: 'a1d10000-0000-4000-8000-000000000010',
  fullName: 'Ana Silva',
  displayName: 'Ana',
  email: 'ana@example.com',
  roleId: null,
  photo: false,
};

describe('UserActions', () => {
  it('hides operations the server would refuse', async () => {
    const userEvents = userEvent.setup();
    render(
      <UserActions
        user={user}
        roles={[{ id: 'role', name: 'estoque' }]}
        allow={{
          fullName: true,
          role: false,
          disable: false,
          enable: false,
          remove: false,
          anonymize: false,
        }}
      />,
    );
    expect(
      screen.getByRole('textbox', { name: 'Nome completo' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Desabilitar' }),
    ).not.toBeInTheDocument();
    await userEvents.click(
      screen.getByRole('button', { name: 'Ações de Ana' }),
    );
    const disable = await screen.findByRole('menuitem', {
      name: 'Desabilitar',
    });
    expect(disable).toHaveAttribute('aria-disabled', 'true');
    await userEvents.click(disable);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the photo and a removed account without a stored name', () => {
    render(
      <UserActions
        user={{
          ...user,
          displayName: null,
          fullName: null,
          photo: true,
        }}
        roles={[{ id: 'role', name: 'estoque' }]}
        allow={{
          fullName: true,
          role: false,
          disable: false,
          enable: false,
          remove: false,
          anonymize: false,
        }}
      />,
    );
    expect(screen.getByText('Usuário removido')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Nome completo' })).toHaveValue(
      '',
    );
    expect(document.querySelector('img')).toHaveAttribute(
      'src',
      `/admin/api/avatar/${user.id}`,
    );
  });

  it('offers disable, delete, and typed anonymizing when allowed', async () => {
    const userEvents = userEvent.setup();
    render(
      <UserActions
        user={user}
        roles={[]}
        allow={{
          fullName: false,
          role: true,
          disable: true,
          enable: true,
          remove: true,
          anonymize: true,
        }}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Desabilitar' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Habilitar' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Excluir' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Anonimizar' })).toBeVisible();
    await userEvents.click(
      screen.getByRole('button', { name: 'Ações de Ana' }),
    );
    await userEvents.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Desabilitar usuário' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
  });
});
