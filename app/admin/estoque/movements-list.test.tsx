import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { MovementItem } from '@/lib/inventory/io/movements';

import { reverseMovementAction } from './actions';
import { MovementsList } from './movements-list';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ reverseMovementAction: vi.fn() }));
const reverse = vi.mocked(reverseMovementAction);

const movement: MovementItem = {
  id: 'm1',
  variant: { id: 'v1', title: 'Bola · Tamanho: M' },
  quantity: 5,
  balanceAfter: 12,
  reason: 'saldo_inicial',
  note: null,
  reversed: false,
  purchaseId: null,
  author: 'Admin',
  createdAt: '2026-12-12T12:00:00.000Z',
};

function renderList(props: Partial<Parameters<typeof MovementsList>[0]> = {}) {
  render(
    <ToastProvider>
      <MovementsList
        items={[movement]}
        canEdit
        firstHref={null}
        nextHref={null}
        empty={<p>Nada ainda</p>}
        {...props}
      />
    </ToastProvider>,
  );
}

async function confirmReversal(
  effect = 'Registra uma saída de 5 unidades de Bola · Tamanho: M.',
) {
  await userEvent.click(screen.getByRole('button', { name: /^Ações de/ }));
  await userEvent.click(
    await screen.findByRole('menuitem', { name: 'Estornar' }),
  );
  const dialog = await screen.findByRole('dialog', {
    name: 'Estornar movimento',
  });
  expect(dialog).toHaveTextContent(effect);
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Estornar movimento' }),
  );
}

describe('MovementsList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reverse.mockResolvedValue({ ok: true });
  });

  it('links the movements of a purchase to it', () => {
    renderList({
      items: [
        { ...movement, reason: 'compra', purchaseId: 'p1' },
        {
          ...movement,
          id: 'm2',
          quantity: -5,
          reason: 'estorno',
          purchaseId: 'p1',
        },
        { ...movement, id: 'm3', reason: 'compra' },
      ],
    });
    const [entry, reversal, plain] = screen.getAllByRole('listitem');
    expect(
      within(entry!).getByRole('link', { name: 'Compra' }),
    ).toHaveAttribute('href', '/admin/compras/p1');
    expect(entry).toHaveTextContent(/MotivoCompra$/);
    expect(reversal).toHaveTextContent(/MotivoEstorno · Compra$/);
    expect(plain).toHaveTextContent(/MotivoCompra$/);
    expect(within(plain!).queryByRole('link')).toBeNull();
    // A purchase is cancelled as a whole, never one entry at a time.
    expect(screen.queryByRole('button', { name: /^Ações de/ })).toBeNull();
  });

  it('shows what moved, why, by whom and the balance after it', () => {
    renderList({
      showVariant: true,
      items: [
        movement,
        {
          ...movement,
          id: 'm2',
          quantity: -12,
          balanceAfter: 0,
          reason: 'outro',
          note: 'Amostra para evento.',
          reversed: true,
          author: null,
        },
      ],
    });
    const [entry, exit] = screen.getAllByRole('listitem');
    expect(entry).toHaveTextContent(/^Bola · Tamanho: M\+5 unidades/);
    expect(entry).toHaveTextContent(
      /Data.+TipoEntradaSaldo depois12 UNAutorAdminMotivoSaldo inicial$/,
    );
    expect(
      within(entry!).getByRole('link', { name: 'Bola · Tamanho: M' }),
    ).toHaveAttribute('href', '/admin/estoque/v1');
    expect(exit).toHaveTextContent('−12 unidadesEstornado');
    expect(exit).toHaveTextContent('0 UN');
    expect(exit).toHaveTextContent('Usuário removido');
    expect(exit).toHaveTextContent('Amostra para evento.');
    expect(within(exit!).queryByRole('button')).toBeNull();
  });

  it('titles the card with the quantity where the page names the product', () => {
    renderList({ items: [{ ...movement, reversed: true }] });
    const card = screen.getByRole('listitem');
    expect(card).toHaveTextContent(/^\+5 unidadesEstornado/);
    expect(card).not.toHaveTextContent('Bola');
    expect(within(card).queryByRole('link')).toBeNull();
  });

  it('reverses a movement after a confirmation', async () => {
    renderList();
    await confirmReversal();
    await waitFor(() => expect(reverse).toHaveBeenCalledWith('m1'));
    expect(await screen.findByText('Movimento estornado')).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it('explains a refused reversal and refreshes the list', async () => {
    reverse.mockResolvedValue({
      ok: false,
      errors: { form: 'Este movimento já foi estornado.' },
    });
    renderList();
    await confirmReversal();
    expect(
      await screen.findByText('Este movimento já foi estornado.'),
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it('says that reversing an exit brings the units back', async () => {
    renderList({ items: [{ ...movement, quantity: -1, reason: 'perda' }] });
    await confirmReversal(
      'Registra uma entrada de 1 unidade de Bola · Tamanho: M.',
    );
    await waitFor(() => expect(reverse).toHaveBeenCalledWith('m1'));
  });

  it('asks to try again when a refusal has no message', async () => {
    reverse.mockResolvedValue({ ok: false, errors: {} });
    renderList();
    await confirmReversal();
    expect(await screen.findByText('Tente novamente.')).toBeInTheDocument();
  });

  it('explains an unexpected failure', async () => {
    reverse.mockRejectedValue(new Error('offline'));
    renderList();
    await confirmReversal();
    expect(
      await screen.findByText('Não foi possível estornar'),
    ).toBeInTheDocument();
  });

  it('offers no reversal to a viewer', () => {
    renderList({ canEdit: false });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('links the pages, and shows the empty content without movements', () => {
    renderList({ items: [], firstHref: '/inicio', nextHref: '/proxima' });
    expect(screen.getByText('Nada ainda')).toBeInTheDocument();
    const pages = screen.getByRole('navigation', {
      name: 'Páginas de movimentos',
    });
    expect(
      within(pages).getByRole('link', { name: 'Mais recentes' }),
    ).toHaveAttribute('href', '/inicio');
    expect(
      within(pages).getByRole('link', { name: 'Próximos' }),
    ).toHaveAttribute('href', '/proxima');
  });
  it('links only the pages that exist', () => {
    renderList({ nextHref: '/proxima' });
    expect(screen.getByRole('link', { name: 'Próximos' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mais recentes' })).toBeNull();
    cleanup();
    renderList({ firstHref: '/inicio' });
    expect(
      screen.getByRole('link', { name: 'Mais recentes' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Próximos' })).toBeNull();
  });
});
