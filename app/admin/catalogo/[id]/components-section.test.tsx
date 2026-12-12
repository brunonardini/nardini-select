import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { removeComponentAction, saveComponentAction } from '../actions';
import { ComponentsSection } from './components-section';
import { PRODUCT_ID } from './fixtures';

vi.mock('../actions', () => ({
  saveComponentAction: vi.fn(),
  removeComponentAction: vi.fn(),
}));

const save = vi.mocked(saveComponentAction);
const remove = vi.mocked(removeComponentAction);
const onSaved = vi.fn();

const BALL = 'a1d70000-0000-4000-8000-000000000001';
const LEASH = 'a1d70000-0000-4000-8000-000000000002';
const BOWL = 'a1d70000-0000-4000-8000-000000000003';

const COMPONENTS = [
  {
    variantId: BALL,
    title: 'Bola · Tamanho: M',
    sku: 'BOLA-M',
    quantity: 2,
    available: true,
  },
  {
    variantId: LEASH,
    title: 'Guia',
    sku: null,
    quantity: 1,
    available: false,
  },
];
const CHOICES = [
  { id: BALL, title: 'Bola · Tamanho: M' },
  { id: BOWL, title: 'Comedouro' },
];

function renderSection(
  props: Partial<Parameters<typeof ComponentsSection>[0]> = {},
) {
  render(
    <ToastProvider>
      <main>
        <ComponentsSection
          productId={PRODUCT_ID}
          version={4}
          unsaved={false}
          components={COMPONENTS}
          choices={CHOICES}
          canEdit
          onSaved={onSaved}
          {...props}
        />
      </main>
    </ToastProvider>,
  );
}

const addButton = () =>
  screen.getByRole('button', { name: 'Adicionar componente' });

async function openAdd() {
  await userEvent.click(addButton());
  return screen.findByRole('dialog', { name: 'Adicionar componente' });
}

async function menu(title: string, item: string) {
  await userEvent.click(
    screen.getByRole('button', { name: `Ações de ${title}` }),
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: item }, { timeout: 5000 }),
  );
}

async function confirmRemoval(title: string) {
  await menu(title, 'Remover');
  const dialog = await screen.findByRole('dialog', {
    name: 'Remover componente',
  });
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Remover componente' }),
  );
}

describe('ComponentsSection', { timeout: 30_000 }, () => {
  beforeEach(() => {
    for (const mock of [save, remove, onSaved]) mock.mockReset();
  });

  it('lists the components with quantity, SKU and availability', () => {
    renderSection();
    const list = screen.getByRole('list', { name: 'Componentes do kit' });
    const [ball, leash] = within(list).getAllByRole('listitem') as [
      HTMLElement,
      HTMLElement,
    ];
    expect(ball).toHaveTextContent('2 unidades · BOLA-M');
    expect(within(ball).queryByText('Fora da loja')).toBeNull();
    expect(leash).toHaveTextContent('1 unidade · Sem SKU');
    expect(within(leash).getByText('Fora da loja')).toBeVisible();
  });

  it('shows no controls to a viewer', () => {
    renderSection({ canEdit: false, choices: [] });
    expect(
      screen.queryByRole('button', { name: 'Adicionar componente' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /^Ações de/ })).toBeNull();
  });

  it('waits for the type change to be saved', () => {
    renderSection({ unsaved: true, components: [], choices: [] });
    expect(screen.getByText('Nenhum componente no kit.')).toBeVisible();
    expect(screen.getByText(/Salve a mudança de tipo antes/)).toBeVisible();
    expect(addButton()).toBeDisabled();
  });

  it('explains why nothing can be added', () => {
    renderSection({ components: [], choices: [] });
    expect(screen.getByText(/Nenhum produto ativo/)).toBeVisible();
    expect(addButton()).toBeDisabled();
  });

  it('says when every active product is already in the kit', () => {
    renderSection({ choices: [CHOICES[0]!] });
    expect(
      screen.getByText('Todos os produtos ativos já estão no kit.'),
    ).toBeVisible();
  });

  it('adds a component that is not in the kit yet', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection();
    const dialog = await openAdd();
    await userEvent.click(
      within(dialog).getByRole('combobox', { name: 'Produto' }),
    );
    expect(
      screen.queryByRole('option', { name: 'Bola · Tamanho: M' }),
    ).toBeNull();
    await userEvent.click(
      await screen.findByRole('option', { name: 'Comedouro' }),
    );
    const quantity = within(dialog).getByLabelText('Quantidade no kit');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '3');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar componente' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(save).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      variantId: BOWL,
      quantity: '3',
      isNew: true,
    });
    // The toast is a dialog too, so look for this one by name.
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Adicionar componente' }),
      ).toBeNull(),
    );
  });

  it('keeps the dialog open with the errors, then closes it', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: {
        form: 'Um kit tem no máximo 20 componentes.',
        variantId: 'Escolha um produto da lista.',
        quantity: 'Informe de 1 a 100 unidades.',
      },
    });
    renderSection();
    const dialog = await openAdd();
    const submit = within(dialog).getByRole('button', {
      name: 'Salvar componente',
    });
    await userEvent.click(submit);
    expect(
      await within(dialog).findByText('Um kit tem no máximo 20 componentes.'),
    ).toBeVisible();
    expect(
      within(dialog).getByText('Escolha um produto da lista.'),
    ).toBeVisible();
    expect(
      within(dialog).getByText('Informe de 1 a 100 unidades.'),
    ).toBeVisible();

    save.mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(submit);
    expect(
      await within(dialog).findByText(
        'Não foi possível salvar. Tente novamente.',
      ),
    ).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('edits only the quantity of a component', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection();
    await menu('Bola · Tamanho: M', 'Editar');
    const dialog = await screen.findByRole('dialog', {
      name: 'Editar componente',
    });
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    expect(within(dialog).getByLabelText('Quantidade no kit')).toHaveValue('2');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar componente' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ variantId: BALL, quantity: '2', isNew: false }),
    );
  });

  it('removes a component after a confirmation', async () => {
    remove.mockResolvedValueOnce({ ok: true, version: 6 });
    renderSection();
    await confirmRemoval('Guia');
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(6));
    expect(remove).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      variantId: LEASH,
    });
  });

  it('tells why a removal was refused', async () => {
    remove.mockResolvedValueOnce({
      ok: false,
      errors: { form: 'Falta algo.' },
    });
    renderSection();
    await confirmRemoval('Guia');
    expect((await screen.findAllByText('Falta algo.'))[0]).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it.each([
    [
      'no message',
      () => remove.mockResolvedValueOnce({ ok: false, errors: {} }),
    ],
    ['a failed call', () => remove.mockRejectedValueOnce(new Error('offline'))],
  ])('asks to retry a removal after %s', async (_case, arrange) => {
    arrange();
    renderSection();
    await confirmRemoval('Guia');
    expect((await screen.findAllByText('Tente novamente.'))[0]).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('cancels a removal', async () => {
    renderSection();
    await menu('Guia', 'Remover');
    await screen.findByRole('dialog', { name: 'Remover componente' });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(remove).not.toHaveBeenCalled();
  });
});
