import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { deleteSupplierAction, saveSupplierAction } from './actions';
import { SuppliersList } from './suppliers-list';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  saveSupplierAction: vi.fn(),
  deleteSupplierAction: vi.fn(),
}));

const save = vi.mocked(saveSupplierAction);
const remove = vi.mocked(deleteSupplierAction);

const suppliers = [
  {
    id: 'a',
    name: 'Campo Manso',
    cnpj: '11222333000181',
    purchaseCount: 3,
  },
  { id: 'b', name: 'Trilha Curta', cnpj: null, purchaseCount: 0 },
];

function renderList(list = suppliers, canEdit = true) {
  render(
    <ToastProvider>
      <main>
        <SuppliersList suppliers={list} canEdit={canEdit} />
      </main>
    </ToastProvider>,
  );
}

async function menu(name: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Ações de ${name}` }),
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: item }, { timeout: 5000 }),
  );
}

describe('SuppliersList', { timeout: 30_000 }, () => {
  beforeEach(() => {
    refresh.mockReset();
    save.mockReset();
    remove.mockReset();
  });

  it('says when there is no supplier and hides edits from viewers', () => {
    renderList([], false);
    expect(
      screen.getByRole('heading', { name: 'Por aqui, ainda nada.' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Novo fornecedor' }),
    ).toBeNull();
  });

  it('lists suppliers without actions for viewers', () => {
    renderList(suppliers, false);
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('CNPJ 11.222.333/0001-81');
    expect(first).toHaveTextContent('3 compras');
    expect(second).toHaveTextContent('Sem CNPJ');
    expect(
      screen.queryByRole('button', { name: 'Ações de Campo Manso' }),
    ).toBeNull();
  });

  it('creates a supplier', async () => {
    save.mockResolvedValueOnce({ ok: true, id: 'new-id' });
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Novo fornecedor' }),
    );
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Nome' }),
      'Mordida Firme',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar fornecedor' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Novo fornecedor' }),
      ).toBeNull(),
    );
    expect(save).toHaveBeenCalledWith({
      id: null,
      name: 'Mordida Firme',
      cnpj: '',
    });
    expect(await screen.findByText('Fornecedor salvo')).toBeVisible();
  });

  it('keeps the edit open with a field error', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: { name: 'Já existe um fornecedor com esse nome.' },
    });
    renderList();
    await menu('Campo Manso', 'Editar');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Salvar fornecedor' }),
    );
    expect(
      await screen.findByText('Já existe um fornecedor com esse nome.'),
    ).toBeVisible();
    expect(save).toHaveBeenLastCalledWith({
      id: 'a',
      name: 'Campo Manso',
      cnpj: '11.222.333/0001-81',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Editar fornecedor' }),
      ).toBeNull(),
    );
  });

  it.each([
    [
      'a form error',
      { ok: false as const, errors: { form: 'Fornecedor não encontrado.' } },
      'Fornecedor não encontrado.',
    ],
    [
      'a failure',
      new Error('offline'),
      'Não foi possível salvar. Tente novamente.',
    ],
  ])('shows %s in the dialog', async (_name, outcome, text) => {
    if (outcome instanceof Error) save.mockRejectedValueOnce(outcome);
    else save.mockResolvedValueOnce(outcome);
    renderList();
    await menu('Campo Manso', 'Editar');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Salvar fornecedor' }),
    );
    expect(
      within(
        screen.getByRole('dialog', { name: 'Editar fornecedor' }),
      ).getByText(text),
    ).toBeVisible();
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Este fornecedor tem compras.' } },
      'Este fornecedor tem compras.',
    ],
    [
      'a refusal without a message',
      { ok: false as const, errors: {} },
      'Tente novamente.',
    ],
    ['a failure', new Error('offline'), 'Tente novamente.'],
  ])('reports %s when deleting', async (_name, outcome, text) => {
    if (outcome instanceof Error) remove.mockRejectedValueOnce(outcome);
    else remove.mockResolvedValueOnce(outcome);
    renderList();
    await menu('Trilha Curta', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir fornecedor' }),
    );
    expect(await screen.findByText(text)).toBeVisible();
  });

  it('deletes an unused supplier, or closes on cancel', async () => {
    remove.mockResolvedValueOnce({ ok: true });
    renderList();
    await menu('Trilha Curta', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await menu('Trilha Curta', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir fornecedor' }),
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('b'));
    expect(await screen.findByText('Fornecedor excluído')).toBeVisible();
  });
});
