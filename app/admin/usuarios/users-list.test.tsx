import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import * as listQuery from '@/lib/users/logic/list-query';
import {
  DEFAULT_QUERY,
  type UserCard,
  type UserPage,
} from '@/lib/users/logic/list-query';

import {
  disableListedAccount,
  enableListedAccount,
  removeListedAccount,
} from './actions';
import { statusText, UsersList } from './users-list';

vi.mock('./actions', () => ({
  disableListedAccount: vi.fn(),
  enableListedAccount: vi.fn(),
  removeListedAccount: vi.fn(),
  anonymizeListedAccount: vi.fn(),
}));

const ROLE = '11111111-1111-4111-8111-111111111111';

function card(index: number, fields: Partial<UserCard> = {}): UserCard {
  return {
    id: `u${index}`,
    name: `Pessoa ${index}`,
    email: `pessoa${index}@exemplo.com`,
    roleName: 'Estoque',
    state: 'Ativo',
    lastLoginAt: '2026-11-20T12:00:00.000Z',
    photo: false,
    fullName: `Pessoa ${index}`,
    canDisable: false,
    canEnable: false,
    canRemove: false,
    canAnonymize: false,
    ...fields,
  };
}

const fetchMock = vi.fn<typeof fetch>();

function respondWith(page: UserPage, status = 200) {
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(page), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
}

function lastBody() {
  return JSON.parse(String(fetchMock.mock.calls.at(-1)?.[1]?.body));
}

function renderList() {
  return render(
    <ToastProvider>
      <UsersList
        roles={[{ id: ROLE, name: 'Estoque' }]}
        initialQuery={DEFAULT_QUERY}
        pageSizeInAddress={false}
      />
    </ToastProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/admin/usuarios');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('UsersList', () => {
  it('shows one placeholder per slot until the first page arrives', () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    const { container } = renderList();
    expect(
      container.querySelectorAll('ul[aria-hidden="true"] li'),
    ).toHaveLength(6);
    expect(screen.getByRole('heading', { name: /Equipe/ })).toHaveTextContent(
      'carregando',
    );
    expect(screen.getByRole('region', { name: 'Resultados' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(
      screen.getByRole('button', { name: 'Página anterior' }),
    ).toBeDisabled();
  });

  it('renders person cards with role, state and last access', async () => {
    respondWith({
      items: [
        card(1, { photo: true }),
        card(2, {
          name: 'Usuário removido',
          email: null,
          roleName: null,
          state: 'Anonimizado',
          lastLoginAt: null,
        }),
      ],
      total: 2,
      page: 1,
      pageSize: 6,
    });
    renderList();
    const link = await screen.findByRole('link', { name: 'Pessoa 1' });
    expect(link).toHaveAttribute('href', '/admin/usuarios/u1');
    const first = link.closest('li') as HTMLElement;
    expect(within(first).getByRole('presentation')).toHaveAttribute(
      'src',
      expect.stringContaining('/admin/api/avatar/u1'),
    );
    expect(within(first).getByText('pessoa1@exemplo.com')).toBeVisible();
    expect(within(first).getByText('Estoque')).toBeVisible();
    expect(within(first).getByText('Ativo')).toBeVisible();
    const removed = screen
      .getByRole('link', { name: 'Usuário removido' })
      .closest('li') as HTMLElement;
    expect(within(removed).queryByRole('presentation')).not.toBeInTheDocument();
    expect(
      within(removed).queryByRole('button', { name: /Ações de/ }),
    ).not.toBeInTheDocument();
    expect(within(removed).getByText('Sem papel')).toBeVisible();
    expect(within(removed).getByText('Sem registro')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      '2 pessoas encontradas',
    );
    expect(screen.getByText('1–2 de 2')).toBeVisible();
    expect(screen.getByText('Página 1 de 1')).toBeVisible();
    expect(
      within(first).getByRole('button', { name: 'Ações de Pessoa 1' }),
    ).toBeVisible();
  });

  it('disables the card action when the viewer cannot disable that person', async () => {
    const user = userEvent.setup();
    respondWith({
      items: [
        card(1, { canDisable: true }),
        card(2, { name: 'Ana', canDisable: false }),
      ],
      total: 2,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Ana' }),
    );
    const refused = await screen.findByRole('menuitem', {
      name: 'Desabilitar',
    });
    expect(refused).toHaveAttribute('aria-disabled', 'true');
    await user.click(refused);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Ações de Pessoa 1' }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Desabilitar usuário' }),
    ).toBeVisible();
  });

  it('stays on the list and reports a successful disable', async () => {
    const user = userEvent.setup();
    vi.mocked(disableListedAccount).mockResolvedValue({ ok: true });
    respondWith({
      items: [card(1, { canDisable: true })],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    const calls = fetchMock.mock.calls.length;
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Desabilitar',
      }),
    );
    expect(await screen.findByText('Usuário desabilitado')).toBeVisible();
    expect(
      screen.getByText('O acesso foi encerrado em todos os aparelhos.'),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Desabilitar usuário' }),
      ).not.toBeInTheDocument(),
    );
    expect(window.location.pathname).toBe('/admin/usuarios');
    await waitFor(() =>
      expect(fetchMock.mock.calls.length).toBeGreaterThan(calls),
    );
  });

  it('reports a refused disable without reloading the list', async () => {
    const user = userEvent.setup();
    vi.mocked(disableListedAccount).mockResolvedValue({
      ok: false,
      reason: 'last_admin',
      message: 'O sistema precisa de pelo menos um admin ativo.',
    });
    respondWith({
      items: [card(1, { canDisable: true })],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    const calls = fetchMock.mock.calls.length;
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Desabilitar',
      }),
    );
    expect(
      await screen.findByText('Não foi possível desabilitar'),
    ).toBeVisible();
    expect(
      screen.getByText('O sistema precisa de pelo menos um admin ativo.'),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Desabilitar usuário' }),
      ).not.toBeInTheDocument(),
    );
    expect(fetchMock.mock.calls.length).toBe(calls);
    expect(window.location.pathname).toBe('/admin/usuarios');
  });

  it('reports a failed disable request without reloading the list', async () => {
    const user = userEvent.setup();
    vi.mocked(disableListedAccount).mockRejectedValue(new Error('offline'));
    respondWith({
      items: [card(1, { canDisable: true })],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    );
    const calls = fetchMock.mock.calls.length;
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Desabilitar',
      }),
    );
    expect(await screen.findByText('Tente novamente.')).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Desabilitar usuário' }),
      ).not.toBeInTheDocument(),
    );
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('offers enable, delete and anonymize only while the person is disabled', async () => {
    const user = userEvent.setup();
    respondWith({
      items: [
        card(1, {
          state: 'Desabilitado',
          canEnable: true,
          canRemove: true,
          canAnonymize: true,
          fullName: 'Pessoa Completa',
        }),
        card(2, { name: 'Ana', canDisable: true }),
        card(3, {
          name: 'Sem nome',
          state: 'Desabilitado',
          canEnable: true,
          canRemove: false,
          canAnonymize: true,
          fullName: null,
        }),
      ],
      total: 3,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    expect(
      screen.queryByRole('menuitem', { name: 'Desabilitar' }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole('menuitem', { name: 'Habilitar' }),
    ).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Excluir' })).toBeVisible();
    await user.click(screen.getByRole('menuitem', { name: 'Anonimizar' }));
    const dialog = screen.getByRole('dialog', { name: 'Anonimizar usuário' });
    const confirm = within(dialog).getByRole('button', { name: 'Anonimizar' });
    expect(confirm).toBeDisabled();
    await user.type(
      within(dialog).getByRole('textbox', { name: /Pessoa Completa/ }),
      'Pessoa Completa',
    );
    expect(confirm).toBeEnabled();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Ações de Ana' }));
    expect(
      await screen.findByRole('menuitem', { name: 'Desabilitar' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('menuitem', { name: 'Habilitar' }),
    ).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Ações de Sem nome' }));
    expect(
      await screen.findByRole('menuitem', { name: 'Habilitar' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('menuitem', { name: 'Excluir' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Anonimizar' }),
    ).not.toBeInTheDocument();
  });

  it('deletes a disabled account that cannot be enabled again', async () => {
    const user = userEvent.setup();
    vi.mocked(removeListedAccount).mockResolvedValue({ ok: true });
    respondWith({
      items: [
        card(1, {
          state: 'Desabilitado',
          canEnable: false,
          canRemove: true,
          fullName: 'Pessoa 1',
        }),
      ],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    expect(
      screen.queryByRole('menuitem', { name: 'Habilitar' }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
    const dialog = screen.getByRole('dialog', { name: 'Excluir usuário' });
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Excluir usuário definitivamente',
      }),
    );
    expect(await screen.findByText('Usuário excluído')).toBeVisible();
    expect(screen.getByText('A conta foi apagada.')).toBeVisible();
  });

  it('stays on the list and reports a successful enable', async () => {
    const user = userEvent.setup();
    vi.mocked(enableListedAccount).mockResolvedValue({ ok: true });
    respondWith({
      items: [
        card(1, {
          state: 'Desabilitado',
          canEnable: true,
          fullName: 'Pessoa 1',
        }),
      ],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    renderList();
    await user.click(
      await screen.findByRole('button', { name: 'Ações de Pessoa 1' }),
    );
    await user.click(
      await screen.findByRole('menuitem', { name: 'Habilitar' }),
    );
    const calls = fetchMock.mock.calls.length;
    await user.click(
      within(
        screen.getByRole('dialog', { name: 'Habilitar usuário' }),
      ).getByRole('button', { name: 'Habilitar' }),
    );
    expect(await screen.findByText('Usuário habilitado')).toBeVisible();
    expect(
      screen.getByText('A pessoa volta a poder entrar com a conta Google.'),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Habilitar usuário' }),
      ).not.toBeInTheDocument(),
    );
    expect(window.location.pathname).toBe('/admin/usuarios');
    await waitFor(() =>
      expect(fetchMock.mock.calls.length).toBeGreaterThan(calls),
    );
  });

  it('announces a single result', async () => {
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    renderList();
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '1 pessoa encontrada',
      ),
    );
  });

  it('moves between pages and focuses the results', async () => {
    const user = userEvent.setup();
    respondWith({
      items: [1, 2, 3, 4, 5, 6].map((index) => card(index)),
      total: 8,
      page: 1,
      pageSize: 6,
    });
    renderList();
    const next = await screen.findByRole('button', { name: 'Próxima página' });
    expect(screen.getByText('Página 1 de 2')).toBeVisible();
    respondWith({
      items: [card(7), card(8)],
      total: 8,
      page: 2,
      pageSize: 6,
    });
    await user.click(next);
    expect(await screen.findByText('7–8 de 8')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Resultados' })).toHaveFocus();
    expect(lastBody().pagina).toBe('2');
    expect(
      screen.getByRole('button', { name: 'Próxima página' }),
    ).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Página anterior' }));
    await waitFor(() => expect(lastBody().pagina).toBeUndefined());
  });

  it('offers to clear an empty search', async () => {
    const user = userEvent.setup();
    respondWith({ items: [], total: 0, page: 1, pageSize: 6 });
    renderList();
    await user.type(
      screen.getByRole('searchbox', { name: 'Buscar por nome ou e-mail' }),
      'zz',
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Nenhum resultado por aqui.',
      }),
    ).toBeVisible();
    expect(screen.getByText('0–0 de 0')).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: 'Limpar busca e filtros' }),
    );
    expect(
      screen.getByRole('searchbox', { name: 'Buscar por nome ou e-mail' }),
    ).toHaveValue('');
  });

  it('distinguishes an empty team from an unsuccessful search', async () => {
    respondWith({ items: [], total: 0, page: 1, pageSize: 6 });
    renderList();
    expect(
      await screen.findByRole('heading', { name: 'Por aqui, ainda nada.' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Limpar busca e filtros' }),
    ).not.toBeInTheDocument();
  });

  it('returns to the first page when records still exist', async () => {
    const user = userEvent.setup();
    respondWith({ items: [], total: 8, page: 2, pageSize: 6 });
    renderList();
    expect(
      await screen.findByRole('heading', {
        name: 'Nenhum registro nesta página.',
      }),
    ).toBeVisible();
    respondWith({ items: [card(1)], total: 8, page: 1, pageSize: 6 });
    await user.click(
      screen.getByRole('button', { name: 'Voltar à primeira página' }),
    );
    await waitFor(() => expect(lastBody().pagina).toBeUndefined());
    expect(await screen.findByRole('link', { name: 'Pessoa 1' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Resultados' })).toHaveFocus();
  });

  it('shows the error with a retry', async () => {
    const user = userEvent.setup();
    respondWith({ items: [], total: 0, page: 1, pageSize: 6 }, 500);
    renderList();
    expect(
      await screen.findByText('Não foi possível carregar os usuários'),
    ).toBeVisible();
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('link', { name: 'Pessoa 1' })).toBeVisible();
  });

  it('applies filters from the filter panel', async () => {
    const user = userEvent.setup();
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    renderList();
    await screen.findByRole('link', { name: 'Pessoa 1' });
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    await user.click(await screen.findByRole('combobox', { name: 'Papel' }));
    await user.click(await screen.findByRole('option', { name: 'Sem papel' }));
    await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    await waitFor(() => expect(lastBody().papel).toBe('sem-papel'));
    await user.click(screen.getByRole('button', { name: 'Filtros (1)' }));
    await user.click(screen.getByRole('combobox', { name: 'Estado' }));
    await user.click(await screen.findByRole('option', { name: 'Ativo' }));
    await user.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    await waitFor(() => expect(lastBody().estado).toBe('ativo'));
    await user.click(screen.getByRole('button', { name: 'Filtros (2)' }));
    await user.click(
      await screen.findByRole('button', { name: 'Limpar filtros' }),
    );
    expect(screen.getByRole('button', { name: 'Filtros' })).toBeVisible();
    await waitFor(() => expect(lastBody().papel).toBeUndefined());
  });

  it('applies a sort order', async () => {
    const user = userEvent.setup();
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    renderList();
    await screen.findByRole('link', { name: 'Pessoa 1' });
    await user.click(screen.getByRole('button', { name: 'Ordenar' }));
    await user.click(await screen.findByRole('combobox', { name: 'Direção' }));
    await user.click(
      await screen.findByRole('option', { name: 'Decrescente' }),
    );
    await user.click(screen.getByRole('button', { name: 'Aplicar ordem' }));
    await waitFor(() => expect(lastBody().direcao).toBe('desc'));
  });

  it('changes the page size', async () => {
    const user = userEvent.setup();
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    renderList();
    await screen.findByRole('link', { name: 'Pessoa 1' });
    await user.click(screen.getByRole('combobox', { name: 'Por página' }));
    await user.click(await screen.findByRole('option', { name: '3' }));
    await waitFor(() => expect(lastBody().por_pagina).toBe('3'));
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Resultados' })).toHaveFocus(),
    );
  });

  it('says nothing while the total is unknown', () => {
    expect(statusText(null)).toBe('');
  });

  it('ignores a page size outside the allowed set', async () => {
    const user = userEvent.setup();
    respondWith({ items: [card(1)], total: 1, page: 1, pageSize: 6 });
    renderList();
    await screen.findByRole('link', { name: 'Pessoa 1' });
    const pageSizeFrom = vi
      .spyOn(listQuery, 'pageSizeFrom')
      .mockReturnValue(null);
    try {
      const calls = fetchMock.mock.calls.length;
      await user.click(screen.getByRole('combobox', { name: 'Por página' }));
      await user.click(await screen.findByRole('option', { name: '3' }));
      expect(fetchMock.mock.calls.length).toBe(calls);
    } finally {
      pageSizeFrom.mockRestore();
    }
  });
});
