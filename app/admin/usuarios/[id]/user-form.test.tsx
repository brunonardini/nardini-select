import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { UserFormResult } from '@/lib/users/logic/rules';

import { UserForm } from './user-form';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const user: {
  id: string;
  name: string;
  fullName: string | null;
  displayName: string | null;
  email: string;
  roleId: string | null;
} = {
  id: '6f1c1c3e-2a8b-4c7d-9e0f-1a2b3c4d5e6f',
  name: 'Mariana Costa',
  fullName: 'Mariana Costa Ribeiro',
  displayName: 'Mariana Costa',
  email: 'mariana.costa@gmail.com',
  roleId: null,
};

function renderForm(
  action: (
    previous: UserFormResult | null,
    data: FormData,
  ) => Promise<UserFormResult>,
  blocked = { fullName: null, role: null } as {
    fullName: string | null;
    role: string | null;
  },
  fields: Partial<typeof user> = {},
) {
  render(
    <ToastProvider>
      <UserForm
        action={action}
        user={{ ...user, ...fields }}
        roles={[{ id: 'r1', name: 'Estoque' }]}
        blocked={blocked}
        status="Ativo"
        dates={{
          invitedAt: '02/09/2026',
          registeredAt: null,
          lastLoginAt: null,
        }}
      />
    </ToastProvider>,
  );
}

describe('UserForm', () => {
  beforeEach(() => push.mockReset());

  it('shows read-only values and both actions', () => {
    renderForm(vi.fn());
    expect(screen.getByText('mariana.costa@gmail.com')).toBeVisible();
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/admin/usuarios',
    );
    expect(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    ).toBeEnabled();
  });

  it('posts both fields and returns to the list with a notice', async () => {
    const action = vi.fn<
      (
        previous: UserFormResult | null,
        data: FormData,
      ) => Promise<UserFormResult>
    >(async () => ({ ok: true }));
    renderForm(action);
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/usuarios'));
    // Busy until the listing replaces the form.
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    const data = action.mock.calls[0]![1];
    expect(data.get('id')).toBe(user.id);
    expect(data.get('full_name')).toBe('Mariana Costa Ribeiro');
    expect(await screen.findByText('Alterações salvas')).toBeVisible();
  });

  it('marks invalid fields and focuses the summary', async () => {
    renderForm(async () => ({
      ok: false,
      fields: {
        full_name: 'Informe o nome completo.',
        role_id: 'Papel não encontrado.',
      },
    }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Corrija os campos Nome completo e Papel.');
    expect(alert.parentElement).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Nome completo' })).toHaveAttribute(
      'href',
      '#user-full-name',
    );
    expect(
      screen.getByRole('textbox', { name: 'Nome completo' }),
    ).toHaveAttribute('aria-invalid', 'true');
    expect(push).not.toHaveBeenCalled();
  });

  it('names a single invalid field and shows form refusals', async () => {
    const action = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        fields: { full_name: 'Informe o nome completo.' },
      })
      .mockResolvedValueOnce({
        ok: false,
        fields: {},
        message: 'O sistema precisa de pelo menos um admin ativo.',
      });
    renderForm(action);
    const save = screen.getByRole('button', { name: 'Salvar alterações' });
    await userEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Corrija o campo Nome completo.',
    );
    await userEvent.click(save);
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'O sistema precisa de pelo menos um admin ativo.',
      ),
    );
    expect(screen.queryByRole('link', { name: 'Nome completo' })).toBeNull();
  });

  it('starts from an empty name when the account has none', () => {
    renderForm(vi.fn(), { fullName: null, role: null }, { fullName: null });
    expect(screen.getByRole('textbox', { name: 'Nome completo' })).toHaveValue(
      '',
    );
  });

  it('offers only the way back when nothing can be edited', () => {
    renderForm(vi.fn(), {
      fullName: 'Um usuário anonimizado não pode ser alterado.',
      role: 'Um usuário anonimizado não pode ser alterado.',
    });
    expect(
      screen.getByRole('textbox', { name: 'Nome completo' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('link', { name: 'Voltar à listagem' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).toBeNull();
  });
});
