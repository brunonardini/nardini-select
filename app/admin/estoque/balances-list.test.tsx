import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import { parseBalanceQuery } from '@/lib/inventory/logic/balances-query';

import { BalancesList } from './balances-list';

const push = vi.fn();
const replace = vi.fn();
const router = { push, replace, refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ recordMovementAction: vi.fn() }));

const items = [
  { id: 'v1', title: 'Bola', sku: 'BOLA', state: 'Ativo', balance: 3 },
  { id: 'v2', title: 'Sino', sku: null, state: 'Rascunho', balance: 0 },
];

function renderList(
  params: Record<string, string> = {},
  props: Partial<Parameters<typeof BalancesList>[0]> = {},
) {
  render(
    <ToastProvider>
      <BalancesList
        query={parseBalanceQuery(params)}
        result={{ items, total: 30, page: 1 }}
        choices={[{ value: 'v1', label: 'Bola (Ativo)' }]}
        canViewCatalog
        {...props}
      />
    </ToastProvider>,
  );
}
const none = { result: { items: [], total: 0, page: 1 } };
const click = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));
async function choose(field: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('BalancesList', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows each balance and links to the variant', () => {
    renderList();
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('SKU BOLA');
    expect(first).toHaveTextContent('3 unidades');
    expect(second).toHaveTextContent('Sem SKU');
    expect(second).toHaveTextContent('Sem estoque');
    expect(screen.getByRole('link', { name: 'Bola' })).toHaveAttribute(
      'href',
      '/admin/estoque/v1',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      '30 variantes encontradas',
    );
  });

  it('opens the movement dialog only for people who can record one', async () => {
    renderList();
    await click('Novo movimento');
    expect(
      await screen.findByRole('dialog', { name: 'Novo movimento' }),
    ).toBeInTheDocument();
    await click('Cancelar');
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Novo movimento' }),
      ).toBeNull(),
    );
  });

  it('hides “Novo movimento” from viewers', () => {
    renderList({}, { choices: null });
    expect(screen.queryByRole('button', { name: 'Novo movimento' })).toBeNull();
  });

  it('searches, filters, sorts and pages through the address', async () => {
    renderList();
    await userEvent.type(screen.getByRole('searchbox'), 'bola');
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/admin/estoque?busca=bola'),
    );
    await click('Próxima página');
    expect(push).toHaveBeenLastCalledWith('/admin/estoque?pagina=2');
    await choose('Por página', '24');
    expect(push).toHaveBeenLastCalledWith('/admin/estoque?por_pagina=24');

    await click('Filtros');
    await choose('Situação', 'Sem estoque');
    await click('Aplicar filtros');
    expect(push).toHaveBeenLastCalledWith(
      '/admin/estoque?situacao=sem-estoque',
    );

    await click('Ordenar');
    await choose('Ordenar por', 'Saldo');
    await choose('Direção', 'Decrescente');
    await click('Aplicar ordem');
    expect(push).toHaveBeenLastCalledWith(
      '/admin/estoque?ordem=saldo&direcao=desc',
    );
  });

  it('clears the filter in use', async () => {
    renderList({ situacao: 'com-estoque' });
    await click('Filtros (1)');
    await click('Limpar filtros');
    expect(push).toHaveBeenCalledWith('/admin/estoque');
  });

  it('recovers from a search without matches', async () => {
    renderList({ busca: 'nada', ordem: 'saldo' }, none);
    expect(
      screen.getByRole('heading', { name: 'Nenhum resultado por aqui.' }),
    ).toBeInTheDocument();
    await click('Limpar busca e filtros');
    expect(push).toHaveBeenCalledWith('/admin/estoque?ordem=saldo');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('points at the catalog while there is nothing to control', () => {
    renderList({}, none);
    expect(
      screen.getByRole('link', { name: 'Abrir o catálogo' }),
    ).toHaveAttribute('href', '/admin/catalogo');
  });

  it('keeps the catalog link from people who cannot open it', () => {
    renderList({}, { ...none, canViewCatalog: false });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
