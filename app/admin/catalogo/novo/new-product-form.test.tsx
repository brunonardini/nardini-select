import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import type { CatalogResult } from '@/lib/catalog/io/shared';

import { NewProductForm } from './new-product-form';

const push = vi.fn();
const router = { push };
vi.mock('next/navigation', () => ({ useRouter: () => router }));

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
        categories={[{ id: 'c1', name: 'Petiscos naturais' }]}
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
    const data = action.mock.calls[0][1];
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
        name: 'Informe um nome de até 120 caracteres.',
        brandId: 'Escolha uma marca.',
      },
    }));
    renderForm(action, []);
    expect(
      screen.getByText('Cadastre uma marca em Catálogo, Marcas.'),
    ).toBeVisible();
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
    expect(screen.getByText('Corrija os campos indicados.')).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it('shows a form-level refusal without links', async () => {
    renderForm(async () => ({ ok: false, errors: { form: 'Tente de novo.' } }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Criar rascunho' }),
    );
    expect(await screen.findByText('Tente de novo.')).toBeVisible();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
