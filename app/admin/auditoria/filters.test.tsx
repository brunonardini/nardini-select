import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditToolbar } from './filters';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const empty = {
  actorId: null,
  action: null,
  entityType: null,
  entityId: null,
  from: null,
  to: null,
};

async function openFilters(name: string | RegExp = 'Filtros') {
  await userEvent.click(screen.getByRole('button', { name }));
  return screen.findByRole('dialog', { name: 'Filtrar eventos' });
}

describe('AuditToolbar', () => {
  beforeEach(() => push.mockReset());

  it('applies the chosen days and returns to the first page', async () => {
    render(
      <main>
        <AuditToolbar filters={empty} />
      </main>,
    );
    expect(screen.getByText('Sem filtros')).toBeInTheDocument();
    await openFilters();
    await userEvent.type(screen.getByLabelText('De'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Até'), '2026-01-31');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar filtros' }),
    );
    expect(push).toHaveBeenCalledWith(
      '/admin/auditoria?de=2026-01-01&ate=2026-01-31',
    );
  });

  it('shows the filters in use and clears them', async () => {
    render(
      <main>
        <AuditToolbar
          filters={{
            ...empty,
            action: 'user.disabled',
            entityType: 'user',
            actorId: 'actor-1',
          }}
        />
      </main>,
    );
    expect(screen.getByText('3 filtros aplicados')).toBeInTheDocument();
    await openFilters('Filtros (3)');
    expect(screen.getByRole('combobox', { name: 'Ação' })).toHaveTextContent(
      'user.disabled',
    );
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent(
      'Usuário',
    );
    expect(screen.getByLabelText('Ator')).toHaveValue('actor-1');
    await userEvent.click(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    );
    expect(push).toHaveBeenCalledWith('/admin/auditoria');
  });
});
