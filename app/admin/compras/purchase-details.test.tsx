import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';

import { cancelPurchaseAction } from './actions';
import { draft } from './fixtures';
import { PurchaseDetails } from './purchase-details';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ cancelPurchaseAction: vi.fn() }));
const cancel = vi.mocked(cancelPurchaseAction);

const received: PurchaseDetail = {
  ...draft,
  status: 'received',
  version: 3,
  received: { at: '2026-12-02T12:00:00.000Z', by: null },
};

function renderDetails(purchase: PurchaseDetail, canEdit = true) {
  render(
    <ToastProvider>
      <PurchaseDetails purchase={purchase} canEdit={canEdit} />
    </ToastProvider>,
  );
}

async function confirm(name: string) {
  await userEvent.click(screen.getByRole('button', { name }));
  const dialog = await screen.findByRole('dialog', { name });
  expect(dialog).toHaveTextContent('4 unidades (2 itens)');
  await userEvent.click(within(dialog).getByRole('button', { name }));
}

describe('PurchaseDetails', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows every field as text, with no way to change it', () => {
    renderDetails(draft, false);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Campo Manso')).toBeVisible();
    expect(screen.getByText('01/12/2026')).toBeVisible();
    expect(screen.getByText('Bola M · BOLA-M')).toBeVisible();
    expect(screen.getByText('Itens (4 unidades)')).toBeVisible();
    expect(screen.getByText(/^Criada em/)).toHaveTextContent('por Admin');
    expect(
      screen.getByRole('link', { name: 'Voltar à listagem' }),
    ).toHaveAttribute('href', '/admin/compras');
  });

  it('cancels a received purchase', async () => {
    cancel.mockResolvedValueOnce({ ok: true });
    renderDetails(received);
    expect(screen.getByText(/^Recebida em/)).toHaveTextContent(
      'por Usuário removido',
    );
    await confirm('Cancelar compra');
    expect(cancel).toHaveBeenCalledWith({ id: 'p1', version: 3 });
    expect(await screen.findByText('Compra cancelada')).toBeVisible();
    expect(refresh).toHaveBeenCalled();
  });

  it('changes nothing when the confirmation is dismissed', async () => {
    renderDetails(received);
    await userEvent.click(
      screen.getByRole('button', { name: 'Cancelar compra' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Cancelar compra',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancel).not.toHaveBeenCalled();
  });

  it('keeps the reason of a refusal on the page', async () => {
    cancel.mockResolvedValueOnce({
      ok: false,
      errors: { form: 'O cancelamento deixaria o saldo negativo: Bola M.' },
    });
    renderDetails(received);
    await confirm('Cancelar compra');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('A compra não foi cancelada.');
    expect(alert).toHaveTextContent('saldo negativo: Bola M');

    cancel.mockResolvedValueOnce({ ok: false, errors: {} });
    await confirm('Cancelar compra');
    expect(await screen.findByText('Tente novamente.')).toBeVisible();
  });

  it('reports a failure, and sends a draft to the check screen', async () => {
    cancel.mockRejectedValueOnce(new Error('offline'));
    renderDetails(received);
    await confirm('Cancelar compra');
    expect(await screen.findByText('Tente novamente.')).toBeVisible();
    renderDetails(draft);
    expect(
      screen.getByRole('link', { name: 'Receber compra' }),
    ).toHaveAttribute('href', '/admin/compras/p1/receber');
  });

  it('offers nothing on a cancelled purchase', () => {
    renderDetails({
      ...received,
      status: 'cancelled',
      cancelled: { at: '2026-12-03T12:00:00.000Z', by: 'Admin' },
    });
    expect(screen.getByText(/^Cancelada em/)).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
