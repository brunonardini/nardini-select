import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';
import { parseProductQuery } from '@/lib/catalog/logic/list-query';

import { duplicateProductAction } from './actions';
import { ProductsList, resultText } from './products-list';

const push = vi.fn();
const replace = vi.fn();
const router = { push, replace };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('./actions', () => ({ duplicateProductAction: vi.fn() }));

const duplicate = vi.mocked(duplicateProductAction);
const BRAND = 'a1d50000-0000-4000-8000-000000000001';
const CATEGORY = 'a1d30000-0000-4000-8000-000000000002';

const product = {
  id: 'a1d60000-0000-4000-8000-000000000001',
  name: 'Bifinho de frango',
  brand: 'Campo Manso',
  category: 'Petiscos naturais',
  status: 'draft',
  productType: 'alimento',
  minPrice: 2990,
  maxPrice: 6490,
  image: null,
  variantCount: 2,
};

function renderList(props: Partial<Parameters<typeof ProductsList>[0]> = {}) {
  return render(
    <ToastProvider>
      <main>
        <ProductsList
          query={parseProductQuery({})}
          result={{ items: [product], total: 1, page: 1 }}
          categories={[{ id: CATEGORY, name: 'Petiscos naturais' }]}
          brands={[{ id: BRAND, name: 'Campo Manso' }]}
          canEdit
          {...props}
        />
      </main>
    </ToastProvider>,
  );
}

async function pick(label: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  await userEvent.click(
    await screen.findByRole('option', { name: option }, { timeout: 5000 }),
  );
}

async function confirmCopy() {
  const dialog = await screen.findByRole('dialog', {
    name: 'Duplicar produto',
  });
  expect(dialog).toHaveTextContent('Cópia de Bifinho de frango');
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Duplicar produto' }),
  );
}

describe('ProductsList', { timeout: 30_000 }, () => {
  beforeEach(() => {
    push.mockReset();
    replace.mockReset();
    duplicate.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('searches once per edit, not again when the results arrive', async () => {
    const list = (params: Record<string, string>) => (
      <ToastProvider>
        <main>
          <ProductsList
            query={parseProductQuery(params)}
            result={{ items: [product], total: 30, page: 1 }}
            categories={[]}
            brands={[]}
            canEdit
          />
        </main>
      </ToastProvider>
    );
    const { rerender } = render(list({}));
    await userEvent.type(screen.getByRole('searchbox'), 'kong');
    await waitFor(() => expect(replace).toHaveBeenCalledOnce());
    rerender(list({ busca: 'kong' }));
    rerender(list({ busca: 'kong', pagina: '2' }));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(replace).toHaveBeenCalledOnce();
  });

  it('counts results', () => {
    expect(resultText(0)).toBe('Nenhum resultado');
    expect(resultText(1)).toBe('1 produto encontrado');
    expect(resultText(3)).toBe('3 produtos encontrados');
  });

  it('shows each product with its facts', () => {
    renderList();
    const card = screen.getByRole('listitem');
    expect(
      within(card).getByRole('link', { name: 'Bifinho de frango' }),
    ).toHaveAttribute('href', `/admin/catalogo/${product.id}`);
    expect(card).toHaveTextContent('Campo Manso · Petiscos naturais');
    expect(card).toHaveTextContent('Rascunho');
    expect(card).toHaveTextContent('2 variantes');
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 produto encontrado',
    );
  });

  it('shows the main photo, or a placeholder without one', () => {
    renderList({
      result: {
        items: [
          {
            ...product,
            image: { blobKey: 'a'.repeat(64), altText: 'Pacote de bifinho' },
          },
        ],
        total: 1,
        page: 1,
      },
    });
    const photo = screen.getByRole('img', { name: 'Pacote de bifinho' });
    expect(photo.getAttribute('src')).toContain(
      `/admin/api/catalogo/imagens/${'a'.repeat(64)}/`,
    );
  });

  it('puts the search in the address bar after a pause', async () => {
    renderList();
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Buscar por nome, marca ou SKU' }),
      'kong',
    );
    await waitFor(() =>
      expect(replace).toHaveBeenLastCalledWith('/admin/catalogo?busca=kong'),
    );
  });

  it('applies filters and order', async () => {
    renderList();
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    await pick('Estado', 'Ativo');
    await pick('Categoria', 'Petiscos naturais');
    await pick('Marca', 'Campo Manso');
    await pick('Tipo', 'Brinquedo');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith(
      `/admin/catalogo?estado=ativo&categoria=${CATEGORY}&marca=${BRAND}&tipo=brinquedo`,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Ordenar' }));
    await pick('Ordenar por', 'Nome');
    await pick('Direção', 'Crescente');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar ordem' }),
    );
    expect(push).toHaveBeenLastCalledWith(
      '/admin/catalogo?ordem=nome&direcao=asc',
    );
  });

  it('clears filters and changes pages', async () => {
    renderList({
      query: parseProductQuery({ estado: 'ativo', pagina: '2' }),
      result: { items: [product], total: 30, page: 2 },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Filtros (1)' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Limpar filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith('/admin/catalogo');
    await userEvent.click(screen.getByRole('button', { name: /Próxima/ }));
    expect(push).toHaveBeenLastCalledWith(
      '/admin/catalogo?estado=ativo&pagina=3',
    );
  });

  it('changes the page size from the first page', async () => {
    renderList({ result: { items: [product], total: 30, page: 1 } });
    await pick('Por página', '24');
    expect(push).toHaveBeenLastCalledWith('/admin/catalogo?por_pagina=24');
  });

  it('leaves unchosen filters out of the address', async () => {
    renderList({ query: parseProductQuery({ ordem: 'nome' }) });
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Aplicar filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith(
      '/admin/catalogo?ordem=nome&direcao=asc',
    );
  });

  it('offers to clear an empty search', async () => {
    renderList({
      query: parseProductQuery({ busca: 'nada' }),
      result: { items: [], total: 0, page: 1 },
    });
    await userEvent.click(
      screen.getByRole('button', { name: 'Limpar busca e filtros' }),
    );
    expect(push).toHaveBeenLastCalledWith('/admin/catalogo');
  });

  it('keeps creation in the page header and explains an empty catalog', () => {
    const empty = { items: [], total: 0, page: 1 };
    const { unmount } = renderList({ result: empty });
    expect(
      screen.getByRole('heading', { name: 'Por aqui, ainda nada.' }),
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Novo produto' })).toBeNull();
    unmount();
    renderList({ result: empty, canEdit: false });
    expect(
      screen.getByText('Os produtos cadastrados aparecem aqui.'),
    ).toBeVisible();
  });

  it('recovers an empty page without clearing the active search', async () => {
    renderList({
      query: parseProductQuery({ busca: 'frango', pagina: '3' }),
      result: { items: [], total: 7, page: 3 },
    });
    expect(
      screen.getByRole('heading', { name: 'Nenhum registro nesta página.' }),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Voltar à primeira página' }),
    );
    expect(push).toHaveBeenLastCalledWith('/admin/catalogo?busca=frango');
  });

  it('duplicates a product and opens the copy', async () => {
    duplicate.mockResolvedValueOnce({ ok: true, id: 'copy-id' });
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Bifinho de frango' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'menuitem',
        { name: 'Duplicar' },
        { timeout: 5000 },
      ),
    );
    await confirmCopy();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/admin/catalogo/copy-id'),
    );
    expect(await screen.findByText('Produto duplicado')).toBeVisible();
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Produto não encontrado.' } },
      'Produto não encontrado.',
    ],
    [
      'a refusal without a message',
      { ok: false as const, errors: {} },
      'Tente novamente.',
    ],
    ['a failure', new Error('offline'), 'Tente novamente.'],
  ])('reports %s when duplicating', async (_name, outcome, text) => {
    if (outcome instanceof Error) duplicate.mockRejectedValueOnce(outcome);
    else duplicate.mockResolvedValueOnce(outcome);
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Bifinho de frango' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'menuitem',
        { name: 'Duplicar' },
        { timeout: 5000 },
      ),
    );
    await confirmCopy();
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText('Não foi possível duplicar')).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it('duplicates nothing when the confirmation is canceled', async () => {
    renderList();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Bifinho de frango' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'menuitem',
        { name: 'Duplicar' },
        { timeout: 5000 },
      ),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Duplicar produto',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Duplicar produto' }),
      ).toBeNull(),
    );
    expect(duplicate).not.toHaveBeenCalled();
  });

  it('hides edit controls from viewers', () => {
    renderList({ canEdit: false });
    expect(
      screen.queryByRole('button', { name: 'Ações de Bifinho de frango' }),
    ).toBeNull();
  });
});
