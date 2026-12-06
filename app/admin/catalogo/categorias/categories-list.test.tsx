import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import {
  deleteCategoryAction,
  moveCategoryAction,
  saveCategoryAction,
} from './actions';
import { CategoriesList } from './categories-list';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  saveCategoryAction: vi.fn(),
  moveCategoryAction: vi.fn(),
  deleteCategoryAction: vi.fn(),
}));

const save = vi.mocked(saveCategoryAction);
const move = vi.mocked(moveCategoryAction);
const remove = vi.mocked(deleteCategoryAction);

const categories = [
  {
    id: 'a',
    name: 'Passeio',
    parentId: null,
    isActive: true,
    productCount: 2,
    childCount: 1,
  },
  {
    id: 'b',
    name: 'Coleiras',
    parentId: 'a',
    isActive: false,
    productCount: 0,
    childCount: 0,
  },
  {
    id: 'c',
    name: 'Brinquedos',
    parentId: null,
    isActive: true,
    productCount: 0,
    childCount: 0,
  },
];

function renderList(canEdit = true) {
  render(
    <ToastProvider>
      <main>
        <CategoriesList categories={categories} canEdit={canEdit} />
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

describe('CategoriesList', { timeout: 30_000 }, () => {
  beforeEach(() => {
    refresh.mockReset();
    save.mockReset();
    move.mockReset();
    remove.mockReset();
  });

  it('shows children under their parent and hides edits from viewers', () => {
    renderList(false);
    const items = screen.getAllByRole('listitem');
    expect(
      items.map((item) => item.querySelector('span')?.textContent),
    ).toEqual(['Passeio', '— Coleiras', 'Brinquedos']);
    expect(screen.getByText('Inativa')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nova categoria' })).toBeNull();
  });

  it('creates a subcategory', async () => {
    save.mockResolvedValueOnce({ ok: true, id: 'new-id' });
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Nova categoria' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Nova categoria',
    });
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Nome' }),
      'Camas',
    );
    await userEvent.click(
      screen.getByRole('combobox', { name: 'Categoria principal' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'option',
        { name: 'Brinquedos' },
        { timeout: 5000 },
      ),
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ativa' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar categoria' }),
    );
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(save).toHaveBeenCalledWith({
      id: null,
      name: 'Camas',
      parentId: 'c',
      isActive: false,
    });
    expect(refresh).toHaveBeenCalled();
    expect(await screen.findByText('Categoria salva')).toBeVisible();
  });

  it('keeps the dialog open with a field error', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: { name: 'Informe um nome de até 60 caracteres.' },
    });
    renderList();
    await menu('— Coleiras', 'Editar');
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue(
      'Coleiras',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar categoria' }),
    );
    expect(
      await screen.findByText('Informe um nome de até 60 caracteres.'),
    ).toBeVisible();
    expect(save).toHaveBeenLastCalledWith({
      id: 'b',
      name: 'Coleiras',
      parentId: 'a',
      isActive: false,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Editar categoria' }),
      ).toBeNull(),
    );
  });

  it.each([
    [
      'a form error',
      { ok: false as const, errors: { form: 'Categoria não encontrada.' } },
      'Categoria não encontrada.',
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
    await menu('Brinquedos', 'Editar');
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar categoria' }),
    );
    expect(
      within(
        screen.getByRole('dialog', { name: 'Editar categoria' }),
      ).getByText(text),
    ).toBeVisible();
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Esta categoria tem produtos.' } },
      'Esta categoria tem produtos.',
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
    await menu('Brinquedos', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir categoria' }),
    );
    expect(await screen.findByText(text)).toBeVisible();
  });

  it('moves categories among siblings', async () => {
    move.mockResolvedValue({ ok: true });
    renderList();
    await menu('Brinquedos', 'Mover para cima');
    expect(move).toHaveBeenLastCalledWith({ id: 'c', direction: 'up' });
    await menu('Passeio', 'Mover para baixo');
    expect(move).toHaveBeenLastCalledWith({ id: 'a', direction: 'down' });
    expect(await screen.findAllByText('Ordem alterada')).not.toHaveLength(0);
  });

  it('deletes an unused category after confirmation', async () => {
    remove.mockResolvedValueOnce({ ok: true });
    renderList();
    await menu('Brinquedos', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir categoria' }),
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('c'));
    expect(await screen.findByText('Categoria excluída')).toBeVisible();
  });

  it('closes the delete confirmation on cancel', async () => {
    renderList();
    await menu('Brinquedos', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(remove).not.toHaveBeenCalled();
  });
});
