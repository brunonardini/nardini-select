import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { PurchaseItem } from '@/lib/purchasing/io/purchases';
import { parsePurchaseQuery } from '@/lib/purchasing/logic/list-query';

import { deletePurchaseAction, duplicatePurchaseAction } from './actions';
import { PurchasesList } from './purchases-list';

const push = vi.fn();
const refresh = vi.fn();
const router = { push, refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  duplicatePurchaseAction: vi.fn(),
  deletePurchaseAction: vi.fn(),
}));

const SUPPLIER = 'a1d10000-0000-4000-8000-000000000010';
const purchase: PurchaseItem = {
  id: 'p1',
  version: 2,
  supplier: 'Campo Manso',
  purchasedOn: '2026-12-01',
  status: 'draft',
  itemCount: 2,
  totalCents: 35_000,
};

function renderList({
  items = [purchase],
  total = items.length,
  params = {},
  canEdit = true,
}: {
  items?: PurchaseItem[];
  total?: number;
  params?: Record<string, string>;
  canEdit?: boolean;
} = {}) {
  render(
    <ToastProvider>
      <main>
        <PurchasesList
          query={parsePurchaseQuery(params)}
          result={{ items, total, page: 1 }}
          suppliers={[{ id: SUPPLIER, name: 'Campo Manso' }]}
          canEdit={canEdit}
        />
      </main>
    </ToastProvider>,
  );
}

async function run(name: string) {
  await userEvent.click(
    screen.getByRole('button', { name: 'Ações de Campo Manso' }),
  );
  await userEvent.click(await screen.findByRole('menuitem', { name }));
  const dialog = await screen.findByRole('dialog', { name });
  await userEvent.click(within(dialog).getByRole('button', { name }));
}

async function choose(field: string, option: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('PurchasesList', { timeout: 30_000 }, () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows each purchase, and no action to viewers', () => {
    renderList({ canEdit: false });
    const card = screen.getByRole('listitem');
    expect(
      within(card).getByRole('link', { name: 'Campo Manso' }),
    ).toHaveAttribute('href', '/admin/compras/p1');
    expect(card).toHaveTextContent('Compra de 01/12/2026');
    expect(card).toHaveTextContent('Rascunho');
    expect(card).toHaveTextContent('2 itens');
    expect(card).toHaveTextContent(/R\$\s350,00/);
    expect(screen.queryByRole('button', { name: /^Ações/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Nova compra' })).toBeNull();
  });

  it('sends a draft to the check screen to be received', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Campo Manso' }),
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Receber compra' }),
    ).toHaveAttribute('href', '/admin/compras/p1/receber');
  });

  it('only duplicates a purchase that is not a draft', async () => {
    renderList({ items: [{ ...purchase, status: 'received' }] });
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Campo Manso' }),
    );
    await screen.findByRole('menuitem', { name: 'Duplicar compra' });
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });

  it('deletes and duplicates after a confirmation', async () => {
    vi.mocked(deletePurchaseAction).mockResolvedValueOnce({ ok: true });
    vi.mocked(duplicatePurchaseAction).mockResolvedValueOnce({
      ok: true,
      id: 'p2',
    });
    renderList();
    await run('Excluir rascunho');
    expect(await screen.findByText('Rascunho excluído')).toBeVisible();
    expect(deletePurchaseAction).toHaveBeenCalledWith({ id: 'p1', version: 2 });
    expect(refresh).toHaveBeenCalledTimes(1);
    await run('Duplicar compra');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/compras/p2'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'O estado mudou.' } },
      'O estado mudou.',
    ],
    [
      'a refusal without a message',
      { ok: false as const, errors: {} },
      'Tente novamente.',
    ],
    ['a failure', new Error('offline'), 'Tente novamente.'],
  ])('reports %s', async (_name, outcome, message) => {
    const remove = vi.mocked(deletePurchaseAction);
    if (outcome instanceof Error) remove.mockRejectedValueOnce(outcome);
    else remove.mockResolvedValueOnce(outcome);
    renderList();
    await run('Excluir rascunho');
    expect(await screen.findByText('Não foi possível excluir')).toBeVisible();
    expect(screen.getByText(message)).toBeVisible();
  });

  it('filters by supplier and state, and orders by date', async () => {
    renderList();
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    await choose('Fornecedor', 'Campo Manso');
    await choose('Estado', 'Recebida');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith(
      `/admin/compras?fornecedor=${SUPPLIER}&estado=recebida`,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ordenar' }));
    await choose('Data da compra', 'Mais antigas primeiro');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar ordem' }),
    );
    expect(push).toHaveBeenLastCalledWith('/admin/compras?direcao=asc');
  });

  it('keeps the purchase when the confirmation is dismissed', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Campo Manso' }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Excluir rascunho' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Excluir rascunho',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(deletePurchaseAction).not.toHaveBeenCalled();
  });

  it('stays on the listing when a copy is refused', async () => {
    vi.mocked(duplicatePurchaseAction).mockResolvedValueOnce({
      ok: false,
      errors: { form: 'Compra não encontrada.' },
    });
    renderList();
    await run('Duplicar compra');
    expect(await screen.findByText('Não foi possível duplicar')).toBeVisible();
    expect(screen.getByText('Compra não encontrada.')).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it('changes the page size and starts from the first page', async () => {
    renderList({ total: 30, params: { pagina: '2' } });
    await choose('Por página', '24');
    expect(push).toHaveBeenLastCalledWith('/admin/compras?por_pagina=24');
  });

  it('turns pages', async () => {
    renderList({ total: 30 });
    await userEvent.click(screen.getByRole('button', { name: /próxima/i }));
    expect(push).toHaveBeenLastCalledWith('/admin/compras?pagina=2');
  });

  it('tells an empty list from filters without a match', async () => {
    renderList({ items: [], params: { estado: 'cancelada' } });
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith('/admin/compras');
  });

  it('starts empty', () => {
    renderList({ items: [] });
    expect(
      screen.getByText('As compras cadastradas vão aparecer aqui.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nova compra' })).toHaveAttribute(
      'href',
      '/admin/compras/nova',
    );
  });
});
