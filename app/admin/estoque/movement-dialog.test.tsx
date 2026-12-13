import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { recordMovementAction } from './actions';
import { MovementDialog } from './movement-dialog';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ recordMovementAction: vi.fn() }));

const record = vi.mocked(recordMovementAction);
const onClose = vi.fn();
const choices = [
  { value: 'v1', label: 'Bola · Tamanho: M · BOLA-M (Ativo)' },
  { value: 'v2', label: 'Clicker · CLICK (Rascunho)' },
];
const variant = { id: 'v1', title: 'Bola · Tamanho: M' };

function open(props: Partial<Parameters<typeof MovementDialog>[0]> = {}) {
  return render(
    <ToastProvider>
      <MovementDialog
        {...({ choices, onClose, ...props } as Parameters<
          typeof MovementDialog
        >[0])}
      />
    </ToastProvider>,
  );
}

async function choose(field: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

describe('MovementDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    record.mockResolvedValue({ ok: true });
  });

  it('records a movement for the chosen product, kind and reason', async () => {
    open();
    await userEvent.type(
      screen.getByRole('combobox', { name: 'Produto' }),
      'click{Enter}',
    );
    await choose('Tipo', 'Saída');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Quantidade' }),
      '2',
    );
    await choose('Motivo', 'Venda avulsa');
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Observação (opcional)' }),
      'Balcão',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Registrar movimento' }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(record).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      variantId: 'v2',
      kind: 'exit',
      quantity: '2',
      reason: 'venda_avulsa',
      note: 'Balcão',
    });
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByText('Saída registrada')).toBeInTheDocument();
  });

  it('starts the reason over when the kind changes', async () => {
    open();
    await choose('Motivo', 'Saldo inicial');
    await choose('Tipo', 'Saída');
    const reason = () => screen.getByRole('combobox', { name: 'Motivo' });
    expect(reason()).toHaveTextContent('Escolha um motivo');
    await choose('Motivo', 'Venda avulsa');
    await choose('Tipo', 'Entrada');
    expect(reason()).toHaveTextContent('Escolha um motivo');
    await userEvent.click(
      screen.getByRole('button', { name: 'Registrar movimento' }),
    );
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'entry', reason: '' }),
    );
  });

  it('keeps the product and the kind when opened from a variant', async () => {
    open({ choices: undefined, variant, kind: 'entry' } as never);
    expect(
      screen.getByRole('dialog', { name: 'Registrar entrada' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('definition')).toHaveTextContent(variant.title);
    expect(screen.queryByRole('combobox', { name: 'Tipo' })).toBeNull();
    await choose('Motivo', 'Outro');
    expect(
      screen.getByRole('textbox', { name: 'Observação' }),
    ).toBeInTheDocument();
  });

  it('keeps the form and the same id after a refusal', async () => {
    record.mockResolvedValueOnce({
      ok: false,
      errors: {
        quantity: 'Não há unidades em estoque. Registre a entrada que falta.',
        form: 'Confira os dados.',
      },
    });
    open({ choices: undefined, variant, kind: 'exit' } as never);
    const submit = screen.getByRole('button', { name: 'Registrar saída' });
    await userEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Confira os dados.',
    );
    expect(screen.getByText(/Não há unidades em estoque/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(submit);
    await waitFor(() => expect(record).toHaveBeenCalledTimes(2));
    expect(record.mock.calls[1]![0].id).toBe(record.mock.calls[0]![0].id);
  });

  it('explains an unexpected failure', async () => {
    record.mockRejectedValueOnce(new Error('offline'));
    open({ choices: undefined, variant, kind: 'exit' } as never);
    await userEvent.click(
      screen.getByRole('button', { name: 'Registrar saída' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível registrar. Tente novamente.',
    );
  });
});
