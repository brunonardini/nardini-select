import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { CatalogResult } from '@/lib/catalog/io/shared';

import { saveCategoryAction } from '../categorias/actions';
import { saveBrandAction } from '../marcas/actions';
import { NewProductForm } from './new-product-form';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../categorias/actions', () => ({ saveCategoryAction: vi.fn() }));
vi.mock('../marcas/actions', () => ({ saveBrandAction: vi.fn() }));

type Action = (
  previous: CatalogResult<{ id: string }> | null,
  data: FormData,
) => Promise<CatalogResult<{ id: string }>>;

function renderForm(
  action: Action,
  brands = [{ id: 'b1', name: 'Campo Manso' }],
) {
  render(
    <ToastProvider>
      <NewProductForm
        action={action}
        categories={[
          { id: 'c1', name: 'Petiscos naturais', parentId: null },
          { id: 'c2', name: 'Bifes', parentId: 'c1' },
        ]}
        brands={brands}
      />
    </ToastProvider>,
  );
}

async function pick(label: string, option: RegExp | string) {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  await userEvent.click(
    await screen.findByRole('option', { name: option }, { timeout: 5000 }),
  );
}

describe('NewProductForm', { timeout: 30_000 }, () => {
  beforeEach(() => push.mockReset());

  it('creates a draft and opens it', async () => {
    const action = vi.fn<Action>(async () => ({ ok: true, id: 'p1' }));
    renderForm(action);
    expect(
      screen.getByRole('combobox', { name: 'Tipo' }),
    ).toHaveAccessibleDescription(/^O tipo não muda depois do cadastro\./);
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toContain('Vestível: coleiras, peitorais, guias e roupas.');
    expect(
      screen.getAllByRole('combobox').map((field) => field.getAttribute('id')),
    ).toEqual(['product-brandId', 'product-categoryId', 'product-productType']);
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Nome' }),
      'Bifinho',
    );
    await pick('Tipo', /^Alimento/);
    await pick('Categoria', 'Petiscos naturais');
    await pick('Marca', 'Campo Manso');
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar rascunho' }),
    );
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/admin/catalogo/p1'),
    );
    const data = action.mock.calls[0]![1];
    expect(Object.fromEntries(data)).toEqual({
      name: 'Bifinho',
      productType: 'alimento',
      categoryId: 'c1',
      brandId: 'b1',
    });
    expect(await screen.findByText('Rascunho criado')).toBeVisible();
  });

  it('lists the fields to fix', async () => {
    const action = vi.fn<Action>(async () => ({
      ok: false,
      errors: {
        productType: 'Escolha um tipo.',
        name: 'Informe um nome de até 120 caracteres.',
        brandId: 'Escolha uma marca.',
      },
    }));
    renderForm(action, []);
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar rascunho' }),
    );
    expect(await screen.findByRole('link', { name: 'Nome' })).toHaveAttribute(
      'href',
      '#product-name',
    );
    expect(screen.getByRole('link', { name: 'Marca' })).toHaveAttribute(
      'href',
      '#product-brandId',
    );
    expect(
      screen
        .getAllByRole('link')
        .slice(0, 3)
        .map((link) => link.textContent),
    ).toEqual(['Nome', 'Marca', 'Tipo']);
    expect(screen.getByText('Corrija os campos indicados.')).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it('creates a category and a brand in place and picks them', async () => {
    vi.mocked(saveCategoryAction).mockResolvedValueOnce({ ok: true, id: 'c9' });
    vi.mocked(saveBrandAction).mockResolvedValueOnce({ ok: true, id: 'b9' });
    const action = vi.fn<Action>(async () => ({ ok: true, id: 'p1' }));
    renderForm(action);
    expect(screen.getByRole('combobox', { name: 'Categoria' })).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Nova categoria' }),
    );
    const category = await screen.findByRole('dialog', {
      name: 'Nova categoria',
    });
    await userEvent.type(
      within(category).getByRole('textbox', { name: 'Nome' }),
      'Camas',
    );
    await userEvent.click(
      within(category).getByRole('button', { name: 'Salvar categoria' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Nova categoria' }),
      ).toBeNull(),
    );
    expect(
      screen.getByRole('combobox', { name: 'Categoria' }),
    ).toHaveTextContent('Camas');

    await userEvent.click(screen.getByRole('button', { name: 'Nova marca' }));
    const brand = await screen.findByRole('dialog', { name: 'Nova marca' });
    await userEvent.type(
      within(brand).getByRole('textbox', { name: 'Nome' }),
      'Trilha',
    );
    await userEvent.click(
      within(brand).getByRole('button', { name: 'Salvar marca' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nova marca' })).toBeNull(),
    );
    expect(screen.getByRole('combobox', { name: 'Marca' })).toHaveTextContent(
      'Trilha',
    );
    expect(await screen.findByText('Marca criada')).toBeVisible();

    await userEvent.click(screen.getByRole('combobox', { name: 'Categoria' }));
    expect(
      await screen.findByRole('option', { name: '— Bifes' }, { timeout: 5000 }),
    ).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(action).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar rascunho' }),
    );
    await waitFor(() => expect(action).toHaveBeenCalled());
    expect(action.mock.calls[0]![1].get('categoryId')).toBe('c9');
    expect(action.mock.calls[0]![1].get('brandId')).toBe('b9');
  });

  it('closes the create dialog on cancel', async () => {
    renderForm(vi.fn<Action>());
    await userEvent.click(screen.getByRole('button', { name: 'Nova marca' }));
    await userEvent.click(
      within(
        await screen.findByRole('dialog', { name: 'Nova marca' }),
      ).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nova marca' })).toBeNull(),
    );
  });

  it('shows a form-level refusal without links', async () => {
    renderForm(async () => ({ ok: false, errors: { form: 'Tente de novo.' } }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar rascunho' }),
    );
    expect(await screen.findByText('Tente de novo.')).toBeVisible();
    for (const name of ['Nome', 'Marca', 'Categoria', 'Tipo']) {
      expect(screen.queryByRole('link', { name })).toBeNull();
    }
  });
});
