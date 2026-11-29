import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { removeListedRole } from './actions';
import { RolesList } from './roles-list';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ removeListedRole: vi.fn() }));

const roles = [
  { id: 'a', name: 'admin', userCount: 1, isSystem: true, canDelete: false },
  { id: 'b', name: 'caixa', userCount: 0, isSystem: false, canDelete: true },
  { id: 'c', name: 'estoque', userCount: 2, isSystem: false, canDelete: false },
];

function renderList() {
  render(
    <ToastProvider>
      <main>
        <RolesList roles={roles} />
      </main>
    </ToastProvider>,
  );
}

async function deleteCaixa() {
  await userEvent.click(screen.getByRole('button', { name: 'Ações de caixa' }));
  await userEvent.click(
    await screen.findByRole('menuitem', { name: 'Excluir' }),
  );
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Excluir papel definitivamente',
    }),
  );
}

describe('RolesList', () => {
  beforeEach(() => {
    refresh.mockReset();
    vi.mocked(removeListedRole).mockReset();
  });

  it('links each role and counts its users', () => {
    renderList();
    expect(screen.getByRole('link', { name: 'estoque' })).toHaveAttribute(
      'href',
      '/admin/papeis/c',
    );
    expect(screen.getByText('Papel do sistema')).toBeVisible();
    expect(screen.getByText('Nenhum usuário')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ações de admin' })).toBeNull();
  });

  it('keeps delete disabled for a role in use', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de estoque' }),
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Excluir' }),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  it('deletes an unused role and refreshes the list', async () => {
    vi.mocked(removeListedRole).mockResolvedValue({ ok: true });
    renderList();
    await deleteCaixa();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(await screen.findByText('Papel excluído')).toBeVisible();
  });

  it('reports a refused delete', async () => {
    vi.mocked(removeListedRole).mockResolvedValue({
      ok: false,
      reason: 'in_use',
      message: 'Este papel ainda tem usuários.',
    });
    renderList();
    await deleteCaixa();
    expect(
      await screen.findByText('Este papel ainda tem usuários.'),
    ).toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('reports a failed delete', async () => {
    vi.mocked(removeListedRole).mockRejectedValue(new Error('offline'));
    renderList();
    await deleteCaixa();
    expect(await screen.findByText('Tente novamente.')).toBeVisible();
    expect(refresh).not.toHaveBeenCalled();
  });
  it('closes the confirmation without deleting', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de caixa' }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Excluir' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(removeListedRole).not.toHaveBeenCalled();
  });
});
