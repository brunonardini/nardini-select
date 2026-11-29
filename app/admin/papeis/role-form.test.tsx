import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { RoleFormResult } from '@/lib/roles/logic/rules';

import { RoleForm } from './role-form';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

type Action = (
  previous: RoleFormResult | null,
  data: FormData,
) => Promise<RoleFormResult>;

function renderForm(props: Parameters<typeof RoleForm>[0]) {
  render(
    <ToastProvider>
      <RoleForm {...props} />
    </ToastProvider>,
  );
}

const role = { id: 'r1', name: 'estoque', userCount: 2 };

describe('RoleForm', () => {
  beforeEach(() => push.mockReset());

  it('creates a role and returns to the listing', async () => {
    const action = vi.fn<Action>(async () => ({ ok: true, name: 'caixa' }));
    renderForm({ action });
    expect(screen.queryByText('Usuários')).toBeNull();
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Nome' }),
      'caixa',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Criar papel' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/papeis'));
    expect(action.mock.calls[0][1].get('name')).toBe('caixa');
    expect(await screen.findByText('Papel criado')).toBeVisible();
  });

  it('edits a role with its user count and saves', async () => {
    const action = vi.fn<Action>(async () => ({ ok: true, name: 'loja' }));
    renderForm({ action, role });
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue(
      'estoque',
    );
    expect(screen.getByRole('definition')).toHaveTextContent('2 usuários');
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/papeis'));
    expect(action.mock.calls[0][1].get('id')).toBe('r1');
    expect(await screen.findByText('Alterações salvas')).toBeVisible();
  });

  it('marks the name and focuses the summary', async () => {
    renderForm({
      action: async () => ({
        ok: false,
        nameError: 'Já existe um papel com esse nome.',
      }),
      role,
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Corrija o campo Nome.');
    expect(alert.parentElement).toHaveFocus();
    expect(
      screen.getByRole('textbox', { name: 'Nome' }),
    ).toHaveAccessibleDescription('Já existe um papel com esse nome.');
    expect(screen.getByRole('link', { name: 'Nome' })).toHaveAttribute(
      'href',
      '#role-name',
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('shows a form refusal without a field link', async () => {
    renderForm({
      action: async () => ({ ok: false, message: 'Papel não encontrado.' }),
      role,
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Papel não encontrado.',
    );
    expect(screen.queryByRole('link', { name: 'Nome' })).toBeNull();
  });

  it('locks the system role and offers only the way back', () => {
    renderForm({
      action: vi.fn<Action>(),
      role: { id: 'admin', name: 'admin', userCount: 1 },
      blocked: 'O papel admin não pode ser alterado.',
    });
    expect(screen.getByRole('textbox', { name: 'Nome' })).toBeDisabled();
    expect(
      screen.getByRole('textbox', { name: 'Nome' }),
    ).toHaveAccessibleDescription('O papel admin não pode ser alterado.');
    expect(
      screen.getByRole('link', { name: 'Voltar à listagem' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /Salvar/ })).toBeNull();
  });
});
