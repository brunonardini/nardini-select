import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { receivePurchaseAction } from '../../actions';
import { draft } from '../../fixtures';
import { ReceiptCheck } from './receipt-check';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../actions', () => ({ receivePurchaseAction: vi.fn() }));
const receive = vi.mocked(receivePurchaseAction);

const button = (name: string) => screen.getByRole('button', { name });

async function confirm() {
  await userEvent.click(button('Receber'));
  const dialog = await screen.findByRole('dialog', { name: 'Receber compra' });
  expect(dialog).toHaveTextContent('4 unidades (2 itens)');
  expect(dialog).toHaveTextContent('a compra não pode ser editada');
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Receber compra' }),
  );
}

describe('ReceiptCheck', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    render(
      <ToastProvider>
        <ReceiptCheck purchase={draft} />
      </ToastProvider>,
    );
  });

  it('starts with nothing ticked and unlocks once every item is', async () => {
    const [ball, shampoo] = screen.getAllByRole('checkbox');
    expect(ball).toHaveAccessibleName('Bola M · BOLA-M');
    expect(ball).not.toBeChecked();
    expect(shampoo).not.toBeChecked();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('3 unidades');
    // Checking the goods needs quantities, not costs.
    expect(screen.queryByText(/R\$|Total/)).toBeNull();
    expect(button('Receber')).toBeDisabled();

    await userEvent.click(ball!);
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 de 2 itens conferidos',
    );
    expect(button('Receber')).toBeDisabled();
    await userEvent.click(shampoo!);
    expect(button('Receber')).toBeEnabled();
    await userEvent.click(ball!);
    expect(button('Receber')).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/admin/compras',
    );
  });

  it('ticks and clears every item at once', async () => {
    await userEvent.click(screen.getAllByRole('checkbox')[1]!);
    await userEvent.click(button('Selecionar todos'));
    for (const box of screen.getAllByRole('checkbox'))
      expect(box).toBeChecked();
    expect(button('Receber')).toBeEnabled();
    await userEvent.click(button('Remover seleção'));
    for (const box of screen.getAllByRole('checkbox')) {
      expect(box).not.toBeChecked();
    }
    expect(button('Receber')).toBeDisabled();
  });

  it('receives after the confirmation and returns to the listing', async () => {
    receive.mockResolvedValueOnce({ ok: true });
    await userEvent.click(button('Selecionar todos'));
    await userEvent.click(button('Receber'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(receive).not.toHaveBeenCalled();
    await confirm();
    expect(receive).toHaveBeenCalledWith({ id: 'p1', version: 2 });
    expect(await screen.findByText('Compra recebida')).toBeVisible();
    expect(push).toHaveBeenCalledWith('/admin/compras');
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Esta compra mudou.' } },
      'Esta compra mudou.',
    ],
    [
      'a refusal without a message',
      { ok: false as const, errors: {} },
      'Tente novamente.',
    ],
    ['a failure', new Error('offline'), 'Tente novamente.'],
  ])('stays on the screen after %s', async (_name, outcome, message) => {
    if (outcome instanceof Error) receive.mockRejectedValueOnce(outcome);
    else receive.mockResolvedValueOnce(outcome);
    await userEvent.click(button('Selecionar todos'));
    await confirm();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('A compra não foi recebida.');
    expect(alert).toHaveTextContent(message);
    expect(push).not.toHaveBeenCalled();
  });
});
