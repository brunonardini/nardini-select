import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { PurchaseDetail } from '@/lib/purchasing/io/purchases';

import { savePurchaseAction } from './actions';
import { draft } from './fixtures';
import { saveSupplierAction } from './fornecedores/actions';
import { PurchaseForm } from './purchase-form';

const push = vi.fn();
const router = { push, refresh: vi.fn() };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  savePurchaseAction: vi.fn(),
  cancelPurchaseAction: vi.fn(),
}));
vi.mock('./fornecedores/actions', () => ({ saveSupplierAction: vi.fn() }));
const save = vi.mocked(savePurchaseAction);

function renderForm(purchase: PurchaseDetail | null = null) {
  render(
    <ToastProvider>
      <main>
        <PurchaseForm
          purchase={purchase}
          suppliers={[{ id: 's1', name: 'Campo Manso' }]}
          choices={[
            { value: 'v1', label: 'Bola M · BOLA-M (Ativo)' },
            { value: 'v2', label: 'Shampoo (Ativo)' },
          ]}
          today="2026-12-13"
        />
      </main>
    </ToastProvider>,
  );
}

const submit = () =>
  userEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
const item = (index: number) =>
  within(screen.getByRole('group', { name: `Item ${index}` }));
const total = () =>
  screen.getByText('Total da compra').parentElement!.textContent;

describe('PurchaseForm', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    save.mockResolvedValue({ ok: true, id: 'p1' });
  });

  it('adds and removes items and keeps the total live', async () => {
    renderForm(draft);
    expect(total()).toMatch(/R\$\s35,00$/);
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar item' }),
    );
    expect(screen.getByRole('group', { name: 'Item 3' })).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover item 3' }),
    );
    const quantity = item(1).getByRole('textbox', { name: 'Quantidade' });
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '5');
    expect(total()).toMatch(/R\$\s55,00$/);
    const discount = screen.getByRole('textbox', { name: 'Desconto' });
    await userEvent.clear(discount);
    await userEvent.type(discount, '10');
    await userEvent.tab();
    expect(total()).toMatch(/R\$\s45,00$/);

    // The second item keeps its own values when it becomes the first.
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover item 1' }),
    );
    expect(item(1).getByRole('combobox', { name: 'Produto' })).toHaveValue(
      'Shampoo (Ativo)',
    );
    await submit();
    expect(save).toHaveBeenCalledWith({
      saved: { id: 'p1', version: 2 },
      supplierId: 's1',
      purchasedOn: '2026-12-01',
      documentNumber: 'NF 10',
      note: '',
      freightCents: 500,
      discountCents: 1000,
      items: [{ variantId: 'v2', quantity: '1', unitCostCents: 0 }],
    });
    expect(push).toHaveBeenCalledWith('/admin/compras');
    // Busy until the listing replaces the form.
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    expect(await screen.findByText('Rascunho salvo')).toBeVisible();
  });

  it('receives only what is saved', async () => {
    renderForm(draft);
    const link = () => screen.queryByRole('link', { name: 'Receber compra' });
    expect(link()).toHaveAttribute('href', '/admin/compras/p1/receber');
    const note = screen.getByRole('textbox', { name: 'Observação (opcional)' });
    await userEvent.type(note, 'x');
    expect(link()).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Receber compra' }),
    ).toBeDisabled();
    expect(
      screen.getByText('Salve o rascunho antes de receber.'),
    ).toBeVisible();
    await userEvent.clear(note);
    expect(link()).toBeVisible();
  });

  it('fills a new purchase, with a supplier created in place', async () => {
    vi.mocked(saveSupplierAction).mockResolvedValueOnce({ ok: true, id: 's9' });
    renderForm();
    expect(screen.queryByText('Recebimento')).toBeNull();
    expect(screen.getByLabelText('Data da compra')).toHaveValue('2026-12-13');
    await userEvent.click(
      screen.getByRole('button', { name: 'Novo fornecedor' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Novo fornecedor',
    });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Trilha Curta',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar fornecedor' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: 'Fornecedor' }),
      ).toHaveTextContent('Trilha Curta'),
    );
    expect(save).not.toHaveBeenCalled();

    await userEvent.type(
      item(1).getByRole('combobox', { name: 'Produto' }),
      'shampoo',
    );
    await userEvent.keyboard('{Enter}');
    await userEvent.type(
      item(1).getByRole('textbox', { name: 'Quantidade' }),
      '2',
    );
    await userEvent.type(
      item(1).getByRole('textbox', { name: 'Custo unitário' }),
      '0',
    );
    const freight = screen.getByRole('textbox', {
      name: 'Frete e outros custos',
    });
    await userEvent.clear(freight);
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Número do documento (opcional)' }),
      'NF 7',
    );
    await submit();
    expect(save).toHaveBeenCalledWith({
      saved: null,
      supplierId: 's9',
      purchasedOn: '2026-12-13',
      documentNumber: 'NF 7',
      note: '',
      freightCents: null,
      discountCents: 0,
      items: [{ variantId: 'v2', quantity: '2', unitCostCents: 0 }],
    });
  });

  it('links each refused field, and forgets item errors on removal', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: {
        purchasedOn: 'Informe a data da compra.',
        'items.1.quantity': 'Informe um número inteiro de 1 a 9.999.',
        items: 'Uma compra tem no máximo 100 itens.',
      },
    });
    renderForm(draft);
    await submit();
    expect(
      await screen.findByRole('link', { name: 'Item 2: Quantidade' }),
    ).toHaveAttribute('href', '#purchase-items-1-quantity');
    expect(screen.getByRole('link', { name: 'Itens' })).toHaveAttribute(
      'href',
      '#purchase-items',
    );
    expect(
      screen.getByText('Uma compra tem no máximo 100 itens.'),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover item 2' }),
    );
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      ['Data da compra', 'Cancelar'],
    );
    expect(push).not.toHaveBeenCalled();
  });

  it('saves another date on a draft without a document number', async () => {
    renderForm({ ...draft, documentNumber: null, note: 'Entregar cedo.' });
    expect(
      screen.getByRole('textbox', { name: 'Número do documento (opcional)' }),
    ).toHaveValue('');
    const date = screen.getByLabelText('Data da compra');
    await userEvent.clear(date);
    await userEvent.type(date, '2026-12-10');
    await submit();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        purchasedOn: '2026-12-10',
        documentNumber: '',
        note: 'Entregar cedo.',
      }),
    );
  });

  it('still lists an error for a field it has no label for', async () => {
    save.mockResolvedValueOnce({ ok: false, errors: { outro: 'Confira.' } });
    renderForm(draft);
    await submit();
    expect(await screen.findByRole('link', { name: 'outro' })).toHaveAttribute(
      'href',
      '#purchase-outro',
    );
  });

  it('shows a stale refusal and an unexpected failure', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: { form: 'Esta compra foi alterada por outra pessoa.' },
    });
    renderForm(draft);
    await submit();
    expect(
      await screen.findByText('Esta compra foi alterada por outra pessoa.'),
    ).toBeVisible();
    save.mockRejectedValueOnce(new Error('offline'));
    await submit();
    expect(await screen.findByText('Não foi possível salvar')).toBeVisible();
  });
});
