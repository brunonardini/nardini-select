import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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

  const rootOrder = () =>
    Array.from(
      screen.getByRole('list', { name: 'Categorias principais' }).children,
    ).map((item) =>
      item.querySelector('[aria-haspopup="menu"]')?.getAttribute('aria-label'),
    );

  it('shows children under their parent and hides edits from viewers', () => {
    renderList(false);
    const roots = screen.getByRole('list', { name: 'Categorias principais' });
    expect(within(roots).getByText('Passeio')).toBeInTheDocument();
    const children = screen.getByRole('list', {
      name: 'Subcategorias de Passeio',
    });
    expect(within(children).getByText('Coleiras')).toBeInTheDocument();
    expect(within(children).getAllByText('Inativa')).not.toHaveLength(0);
    expect(screen.getByText('1 subcategoria · 2 produtos')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(
      screen.getByText('A ordem desta lista é a ordem do menu da loja.'),
    ).toBeInTheDocument();
  });

  it('offers a handle per category to editors', () => {
    renderList();
    expect(
      screen.getByRole('button', { name: 'Reordenar Coleiras' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reordenar Brinquedos' }),
    ).toBeInTheDocument();
  });

  it('shows the empty state with the create action', () => {
    render(
      <ToastProvider>
        <main>
          <CategoriesList categories={[]} canEdit />
        </main>
      </ToastProvider>,
    );
    expect(
      screen.getByRole('heading', { name: 'Nenhuma categoria ainda' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Nova categoria' }),
    ).toBeInTheDocument();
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
    await menu('Coleiras', 'Editar');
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

  it('moves a category to a position and keeps focus on its menu', async () => {
    move.mockResolvedValueOnce({ ok: true, position: 1, total: 2 });
    renderList();
    await menu('Brinquedos', 'Mover para o início');
    expect(move).toHaveBeenLastCalledWith({ id: 'c', position: 0 });
    expect(rootOrder()).toEqual(['Ações de Brinquedos', 'Ações de Passeio']);
    expect(await screen.findByText('Ordem salva')).toBeVisible();
    expect(screen.getByText('Brinquedos agora é a 1ª de 2.')).toBeVisible();
    expect(refresh).toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Ações de Brinquedos' }),
      ).toHaveFocus(),
    );
  });

  it('disables moves past the ends of a group', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Passeio' }),
    );
    for (const name of ['Mover para cima', 'Mover para o início']) {
      expect(await screen.findByRole('menuitem', { name })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    }
    expect(
      screen.getByRole('menuitem', { name: 'Mover para o fim' }),
    ).not.toHaveAttribute('aria-disabled');
  });

  it.each([
    ['a refusal', { ok: false as const, errors: { form: 'Recarregue.' } }],
    ['a failure', new Error('offline')],
  ])('puts the order back after %s', async (_name, outcome) => {
    if (outcome instanceof Error) move.mockRejectedValueOnce(outcome);
    else move.mockResolvedValueOnce(outcome);
    renderList();
    await menu('Passeio', 'Mover para baixo');
    expect(move).toHaveBeenLastCalledWith({ id: 'a', position: 1 });
    expect(
      await screen.findByText('Não foi possível salvar a ordem'),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Passeio voltou para a posição anterior. Tente de novo.',
      ),
    ).toBeVisible();
    expect(rootOrder()).toEqual(['Ações de Passeio', 'Ações de Brinquedos']);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('drops the local order when new categories arrive', async () => {
    let finish: (value: {
      ok: true;
      position: number;
      total: number;
    }) => void = () => undefined;
    move.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const view = render(
      <ToastProvider>
        <main>
          <CategoriesList categories={categories} canEdit />
        </main>
      </ToastProvider>,
    );
    await menu('Brinquedos', 'Mover para cima');
    expect(rootOrder()).toEqual(['Ações de Brinquedos', 'Ações de Passeio']);
    expect(screen.getByText('Salvando…')).toBeVisible();
    view.rerender(
      <ToastProvider>
        <main>
          <CategoriesList categories={[...categories]} canEdit />
        </main>
      </ToastProvider>,
    );
    expect(rootOrder()).toEqual(['Ações de Passeio', 'Ações de Brinquedos']);
    await act(async () => finish({ ok: true, position: 1, total: 2 }));
    expect(screen.queryByText('Salvando…')).toBeNull();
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

  it('counts several subcategories in the parent summary', () => {
    render(
      <ToastProvider>
        <main>
          <CategoriesList
            canEdit={false}
            categories={[
              {
                id: 'a',
                name: 'Passeio',
                parentId: null,
                isActive: true,
                productCount: 2,
                childCount: 2,
              },
              {
                id: 'b',
                name: 'Coleiras',
                parentId: 'a',
                isActive: true,
                productCount: 1,
                childCount: 0,
              },
              {
                id: 'd',
                name: 'Guias',
                parentId: 'a',
                isActive: true,
                productCount: 1,
                childCount: 0,
              },
            ]}
          />
        </main>
      </ToastProvider>,
    );
    expect(
      screen.getByText('2 subcategorias · 2 produtos'),
    ).toBeInTheDocument();
  });

  const press = (element: HTMLElement, code: string, key = code) =>
    act(async () => {
      fireEvent.keyDown(element, { code, key });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

  it('saves a keyboard drag in the new position', async () => {
    move.mockResolvedValueOnce({ ok: true, position: 1, total: 2 });
    renderList();
    const handle = screen.getByRole('button', { name: 'Reordenar Brinquedos' });
    handle.focus();
    await press(handle, 'Space', ' ');
    await press(handle, 'ArrowUp');
    await press(handle, 'Space', ' ');
    expect(move).toHaveBeenCalledWith({ id: 'c', position: 0 });
    expect(await screen.findByText('Ordem salva')).toBeVisible();
  });

  it('returns focus to the moved menu when the move blurred it', async () => {
    move.mockResolvedValueOnce({ ok: true, position: 1, total: 2 });
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Brinquedos' }),
    );
    const item = await screen.findByRole('menuitem', {
      name: 'Mover para o início',
    });
    const trigger = screen.getByRole('button', { name: 'Ações de Brinquedos' });
    const original = window.requestAnimationFrame.bind(window);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      original((time) => {
        trigger.blur();
        callback(time);
      }),
    );
    try {
      await userEvent.click(item);
      await waitFor(() => expect(trigger).toHaveFocus());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ignores a drag that lands while another move is still saving', async () => {
    let finish: (value: {
      ok: true;
      position: number;
      total: number;
    }) => void = () => undefined;
    move.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    renderList();
    const handle = screen.getByRole('button', { name: 'Reordenar Brinquedos' });
    handle.focus();
    await press(handle, 'Space', ' ');
    await menu('Passeio', 'Mover para baixo');
    expect(move).toHaveBeenCalledTimes(1);
    await press(handle, 'Space', ' ');
    expect(move).toHaveBeenCalledTimes(1);
    await act(async () => finish({ ok: true, position: 2, total: 2 }));
  });
});
