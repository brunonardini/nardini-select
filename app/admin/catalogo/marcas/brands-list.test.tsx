import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { deleteBrandAction, saveBrandAction } from './actions';
import { BrandsList } from './brands-list';

const refresh = vi.fn();
const router = { refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({
  saveBrandAction: vi.fn(),
  deleteBrandAction: vi.fn(),
}));

const save = vi.mocked(saveBrandAction);
const remove = vi.mocked(deleteBrandAction);

const brands = [
  { id: 'a', name: 'Campo Manso', productCount: 3 },
  { id: 'b', name: 'Trilha Curta', productCount: 0 },
];

function renderList(list = brands, canEdit = true) {
  render(
    <ToastProvider>
      <main>
        <BrandsList brands={list} canEdit={canEdit} />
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

describe('BrandsList', { timeout: 30_000 }, () => {
  beforeEach(() => {
    refresh.mockReset();
    save.mockReset();
    remove.mockReset();
  });

  it('says when there is no brand and hides edits from viewers', () => {
    renderList([], false);
    expect(
      screen.getByRole('heading', { name: 'Nenhuma marca cadastrada' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Nova marca' })).toBeNull();
  });

  it('lists brands without actions for viewers', () => {
    renderList(brands, false);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: 'Ações de Campo Manso' }),
    ).toBeNull();
  });

  it('creates a brand', async () => {
    save.mockResolvedValueOnce({ ok: true, id: 'new-id' });
    renderList();
    await userEvent.click(screen.getByRole('button', { name: 'Nova marca' }));
    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Nome' }),
      'Mordida Firme',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salvar marca' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nova marca' })).toBeNull(),
    );
    expect(save).toHaveBeenCalledWith({ id: null, name: 'Mordida Firme' });
    expect(await screen.findByText('Marca salva')).toBeVisible();
  });

  it('keeps the rename open with a field error', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: { name: 'Já existe uma marca com esse nome.' },
    });
    renderList();
    await menu('Campo Manso', 'Renomear');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Salvar marca' }),
    );
    expect(
      await screen.findByText('Já existe uma marca com esse nome.'),
    ).toBeVisible();
    expect(save).toHaveBeenLastCalledWith({ id: 'a', name: 'Campo Manso' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Renomear marca' }),
      ).toBeNull(),
    );
  });

  it.each([
    [
      'a form error',
      { ok: false as const, errors: { form: 'Marca não encontrada.' } },
      'Marca não encontrada.',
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
    await menu('Campo Manso', 'Renomear');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Salvar marca' }),
    );
    expect(
      within(screen.getByRole('dialog', { name: 'Renomear marca' })).getByText(
        text,
      ),
    ).toBeVisible();
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Esta marca tem produtos.' } },
      'Esta marca tem produtos.',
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
      await screen.findByRole('button', { name: 'Excluir marca' }),
    );
    expect(await screen.findByText(text)).toBeVisible();
  });

  it('deletes an unused brand, or closes on cancel', async () => {
    remove.mockResolvedValueOnce({ ok: true });
    renderList();
    await menu('Trilha Curta', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await menu('Trilha Curta', 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir marca' }),
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('b'));
    expect(await screen.findByText('Marca excluída')).toBeVisible();
  });
});
