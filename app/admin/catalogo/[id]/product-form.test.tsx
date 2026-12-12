import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import {
  saveProductAction,
  saveVariantAction,
  removeImageAction,
  removeComponentAction,
} from '../actions';
import { saveCategoryAction } from '../categorias/actions';
import { activateProductAction } from '../status-actions';
import { saveBrandAction } from '../marcas/actions';
import { PRODUCT_ID, product, SIZE_ID } from './fixtures';
import { errorLabel, fieldId, ProductForm } from './product-form';

const push = vi.fn();
const refresh = vi.fn();
const router = { push, refresh };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../status-actions', () => ({
  activateProductAction: vi.fn(),
  archiveProductAction: vi.fn(),
  restoreProductAction: vi.fn(),
  deleteDraftAction: vi.fn(),
}));
vi.mock('../categorias/actions', () => ({ saveCategoryAction: vi.fn() }));
vi.mock('../marcas/actions', () => ({ saveBrandAction: vi.fn() }));
vi.mock('../actions', () => ({
  saveProductAction: vi.fn(),
  saveVariantAction: vi.fn(),
  removeVariantAction: vi.fn(),
  updateImageAction: vi.fn(),
  moveImageAction: vi.fn(),
  removeImageAction: vi.fn(),
  saveComponentAction: vi.fn(),
  removeComponentAction: vi.fn(),
}));

const save = vi.mocked(saveProductAction);
const removeImage = vi.mocked(removeImageAction);

function renderForm(detail = product(), canEdit = true, canPublish = false) {
  render(
    <ToastProvider>
      <main>
        <ProductForm
          product={detail}
          categories={[
            { id: 'c1', name: 'Petiscos naturais', parentId: null },
            { id: 'c2', name: 'Brinquedos', parentId: null },
          ]}
          brands={[
            { id: 'b1', name: 'Campo Manso' },
            { id: 'b2', name: 'Mordida Firme' },
          ]}
          canEdit={canEdit}
          canPublish={canPublish}
        />
      </main>
    </ToastProvider>,
  );
}

const textbox = (name: string) => screen.getByRole('textbox', { name });

async function pick(label: string | RegExp, option: string | RegExp) {
  await userEvent.click(screen.getByRole('combobox', { name: label }));
  await userEvent.click(
    await screen.findByRole('option', { name: option }, { timeout: 5000 }),
  );
}

async function saveForm() {
  await userEvent.click(
    screen.getByRole('button', { name: 'Salvar alterações' }),
  );
}

function payload() {
  return save.mock.calls.at(-1)?.[0] as Record<string, unknown>;
}

describe('active product guard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists what an active product would lack after a refused save', async () => {
    save.mockResolvedValue({
      ok: false,
      errors: {
        form: 'Um produto ativo precisa continuar completo. Falta: Por que escolhemos. Corrija ou arquive o produto antes.',
      },
      pending: [
        {
          key: 'curatorNote',
          label: 'Por que escolhemos',
          href: '#product-curatorNote',
        },
      ],
    });
    renderForm(product({}, { status: 'active', activatedAt: '2026-12-01' }));
    await saveForm();
    const panel = await screen.findByRole('region', {
      name: 'O que ficaria faltando',
    });
    expect(
      within(panel).getByRole('link', { name: 'Por que escolhemos' }),
    ).toHaveAttribute('href', '#product-curatorNote');
    expect(
      screen.getByText(/Um produto ativo precisa continuar completo/),
    ).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe('publication', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves with the version a status change returned', async () => {
    vi.mocked(activateProductAction).mockResolvedValue({
      ok: true,
      version: 9,
      status: 'active',
    });
    save.mockResolvedValue({ ok: true, version: 10 });
    renderForm(product(), true, true);
    await userEvent.click(screen.getByRole('button', { name: 'Ativar' }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload().version).toBe(9);
  });
});

describe('field helpers', () => {
  it('turns error keys into field ids and section names', () => {
    expect(fieldId('label.composition')).toBe('product-label-composition');
    expect(errorLabel('dosage.0.weightMinKg')).toBe('Rótulo e dosagem');
    expect(errorLabel('options.1')).toBe('Opções');
    expect(errorLabel('mystery')).toBe('Formulário');
  });
});

describe('ProductForm', { timeout: 30_000 }, () => {
  beforeEach(() => {
    push.mockReset();
    refresh.mockReset();
    save.mockReset();
  });

  it('edits every section of a food product and saves', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderForm();
    const name = textbox('Nome');
    await userEvent.clear(name);
    await userEvent.type(name, 'Bifinho de pato');
    await userEvent.clear(textbox('Endereço'));
    await userEvent.type(textbox('Endereço'), 'bifinho-de-pato');
    await pick('Categoria', 'Brinquedos');
    await pick('Marca', 'Mordida Firme');
    await userEvent.type(textbox('Descrição'), 'Assado.');
    await userEvent.click(screen.getByRole('checkbox', { name: /^Pequeno/ }));
    await pick('Tipo de alimento', 'Petisco');
    await userEvent.type(textbox('Por que escolhemos'), 'Um ingrediente.');
    await userEvent.type(textbox('Material'), 'Couro');
    await userEvent.type(textbox('País de origem'), 'Brasil');
    await userEvent.type(textbox('Cuidados e segurança'), 'Supervisione.');
    await userEvent.type(textbox('Registro no MAPA'), 'SP-1');

    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar opção' }),
    );
    await userEvent.type(textbox('Opção 2'), 'Embalagem');
    expect(
      screen.getByRole('button', { name: 'Adicionar opção' }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover opção 2' }),
    );

    await pick('Classificação', 'Petisco');
    await userEvent.type(textbox('Composição'), ' Sal.');
    await userEvent.type(textbox('Fabricante ou importador'), 'Fábrica');
    await userEvent.type(
      textbox('CNPJ do fabricante ou importador'),
      '11222333000181',
    );
    await userEvent.type(textbox('Modo de uso'), 'Ofereça.');
    await userEvent.type(textbox('Conservação depois de aberto'), 'Feche.');
    await userEvent.type(textbox('Consumir em até (horas)'), '72');
    await userEvent.type(textbox('Energia (kcal/kg)'), '3500');
    await userEvent.type(textbox('Rendimento (dias)'), '30');
    await userEvent.type(textbox('Advertências'), 'Não para diabéticos.');
    await userEvent.type(textbox('Proteína bruta (mín.), g/kg'), '650');
    await userEvent.clear(textbox('Umidade (máx.), g/kg'));
    await userEvent.type(textbox('Umidade (máx.), g/kg'), '90');

    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar faixa de dosagem' }),
    );
    const range = screen.getByRole('group', { name: 'Faixa 2' });
    await userEvent.type(
      within(range).getByRole('textbox', {
        name: 'Peso do cão a partir de (kg)',
      }),
      '10',
    );
    await userEvent.type(
      within(range).getByRole('textbox', { name: 'Peso do cão até (kg)' }),
      '25',
    );
    await userEvent.type(
      within(range).getByRole('textbox', { name: 'Quantidade mínima' }),
      '2',
    );
    await userEvent.type(
      within(range).getByRole('textbox', { name: 'Quantidade máxima' }),
      '4',
    );
    await userEvent.click(
      within(range).getByRole('combobox', { name: 'Unidade' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'option',
        { name: 'unidades por dia' },
        { timeout: 5000 },
      ),
    );
    await userEvent.click(
      within(range).getByRole('combobox', { name: 'Fase de vida' }),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Adulto' }, { timeout: 5000 }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover faixa 1' }),
    );

    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Feito sob encomenda' }),
    );
    expect(
      screen.getByRole('checkbox', { name: 'Aceita devolução' }),
    ).not.toBeChecked();
    await userEvent.type(textbox('Prazo de produção (dias)'), '7');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Aceita devolução' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar campo' }),
    );
    await userEvent.type(textbox('Rótulo do campo'), 'Nome para gravar');
    await userEvent.clear(textbox('Máximo de caracteres'));
    await userEvent.type(textbox('Máximo de caracteres'), '12');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Obrigatório' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Adicionar campo' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Remover campo 2' }),
    );

    await saveForm();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/catalogo'));
    expect(payload()).toMatchObject({
      id: PRODUCT_ID,
      version: 4,
      confirmTypeChange: false,
      name: 'Bifinho de pato',
      slug: 'bifinho-de-pato',
      brandId: 'b2',
      categoryId: 'c2',
      description: 'Assado.',
      curatorNote: 'Um ingrediente.',
      material: 'Couro',
      countryOfOrigin: 'Brasil',
      care: 'Supervisione.',
      mapaRegistration: 'SP-1',
      madeToOrder: true,
      leadTimeDays: '7',
      returnable: true,
      options: [{ id: SIZE_ID, name: 'Tamanho' }],
      facets: { porte: ['mini', 'pequeno'], tipo_alimento: ['petisco'] },
      label: {
        classification: 'petisco',
        composition: 'Frango. Sal.',
        manufacturerName: 'Fábrica',
        manufacturerCnpj: '11222333000181',
        usageNotes: 'Ofereça.',
        storageAfterOpening: 'Feche.',
        storageAfterOpeningHours: '72',
        energyKcalPerKg: '3500',
        yieldDays: '30',
        warnings: 'Não para diabéticos.',
      },
      nutrients: [
        { key: 'umidade', value: '90' },
        { key: 'proteina_bruta', value: '650' },
      ],
      dosage: [
        {
          weightMinKg: '10',
          weightMaxKg: '25',
          amountMin: '2',
          amountMax: '4',
          amountUnit: 'unidade',
          lifeStage: 'adulto',
        },
      ],
      personalization: [
        { label: 'Nome para gravar', maxLength: '12', required: false },
      ],
    });
    expect(await screen.findByText('Alterações salvas')).toBeVisible();
  });

  it('clears single facets and classification back to none', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderForm(
      product({
        facets: { tipo_alimento: ['petisco'] },
        label: { ...product().form.label, classification: 'petisco' },
      }),
    );
    await pick('Tipo de alimento', 'Não informado');
    await pick('Classificação', 'Não informada');
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload()).toMatchObject({
      facets: { tipo_alimento: [] },
      label: { classification: '' },
    });
  });

  it('lists the fields to fix and keeps the version', async () => {
    save.mockResolvedValueOnce({
      ok: false,
      errors: {
        name: 'Informe um nome de até 120 caracteres.',
        'dosage.0.weightMinKg': 'Informe o peso, em kg.',
        options: 'A opção Tamanho está em uso pelas variantes.',
      },
    });
    renderForm();
    await saveForm();
    expect(await screen.findByRole('link', { name: 'Nome' })).toHaveAttribute(
      'href',
      '#product-name',
    );
    expect(
      screen.getByRole('link', { name: 'Rótulo e dosagem' }),
    ).toHaveAttribute('href', '#product-dosage-0-weightMinKg');
    expect(
      screen.getByText('A opção Tamanho está em uso pelas variantes.'),
    ).toBeVisible();
    expect(textbox('Nome')).toHaveAccessibleDescription(
      'Informe um nome de até 120 caracteres.',
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it('shows a stale save and a failed save', async () => {
    save
      .mockResolvedValueOnce({
        ok: false,
        stale: true,
        errors: {
          form: 'Este produto foi alterado por outra pessoa. Recarregue a página.',
        },
      })
      .mockRejectedValueOnce(new Error('offline'));
    renderForm();
    await saveForm();
    expect(
      await screen.findByText(
        'Este produto foi alterado por outra pessoa. Recarregue a página.',
      ),
    ).toBeVisible();
    await saveForm();
    expect(await screen.findByText('Não foi possível salvar')).toBeVisible();
  });

  it('asks before a type change drops data, and can be canceled', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderForm();
    await pick('Tipo', /^Brinquedo/);
    const dialog = await screen.findByRole('dialog', {
      name: 'Mudar para Brinquedo?',
    });
    expect(dialog).toHaveTextContent('Rótulo e dosagem');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('textbox', { name: 'Composição' })).toBeVisible();

    await pick('Tipo', /^Brinquedo/);
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Mudar o tipo',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Composição' })).toBeNull(),
    );
    expect(
      screen.getByRole('combobox', { name: 'Intensidade de mastigação' }),
    ).toBeVisible();
    expect(
      screen.getByText(
        'Salve as alterações de tipo e opções antes de editar as variantes.',
      ),
    ).toBeVisible();
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload()).toMatchObject({
      productType: 'brinquedo',
      confirmTypeChange: true,
    });
  });

  it('changes type at once when nothing is lost', async () => {
    renderForm(
      product(
        { productType: 'vestivel', facets: {}, options: [] },
        { variants: [] },
      ),
    );
    await pick('Tipo', /^Outro/);
    expect(screen.queryByRole('dialog')).toBeNull();
    await pick('Tipo', /^Outro/);
    expect(screen.getByText('Nenhuma variante cadastrada.')).toBeVisible();
  });

  it('freezes slug and type once the product was active', () => {
    renderForm(
      product(
        {},
        { status: 'active', activatedAt: '2026-12-02T00:00:00.000Z' },
      ),
    );
    expect(textbox('Endereço')).toBeDisabled();
    expect(textbox('Endereço')).toHaveAccessibleDescription(
      /O endereço não muda depois que o produto foi ativado\./,
    );
    expect(
      screen.getByText('O tipo só muda enquanto o produto é rascunho.'),
    ).toBeVisible();
  });

  it('saves the next main form with the version an image change returned', async () => {
    removeImage.mockResolvedValueOnce({ ok: true, version: 9 });
    save.mockResolvedValueOnce({ ok: true, version: 10 });
    renderForm(
      product(
        {},
        {
          images: [
            {
              id: 'img1',
              blobKey: 'a'.repeat(64),
              width: 1600,
              height: 1200,
              altText: 'Pacote de bifinho',
              variantId: null,
            },
          ],
        },
      ),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Pacote de bifinho' }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Remover' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover imagem' }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );
    await waitFor(() =>
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ version: 9 }),
      ),
    );
  });

  it('is read-only for a viewer', () => {
    renderForm(
      product({
        personalization: [{ label: 'Nome', maxLength: '10', required: true }],
      }),
      false,
    );
    expect(textbox('Nome')).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Salvar alterações' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Adicionar opção' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Adicionar faixa de dosagem' }),
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nova variante' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Remover campo 1' }),
    ).toBeNull();
  });

  it('keeps stored dosage values, other personalization rows and returns', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderForm(
      product({
        dosage: [
          {
            weightMinKg: '0',
            weightMaxKg: '10',
            amountMin: '1',
            amountMax: '2',
            amountUnit: '',
            lifeStage: 'adulto',
          },
        ],
        personalization: [
          { label: 'Nome', maxLength: '10', required: true },
          { label: 'Data', maxLength: '8', required: false },
        ],
      }),
    );
    const range = screen.getByRole('group', { name: 'Faixa 1' });
    expect(
      within(range).getByRole('combobox', { name: 'Fase de vida' }),
    ).toHaveTextContent('Adulto');
    expect(
      within(range).getByRole('combobox', { name: 'Unidade' }),
    ).toHaveTextContent('gramas por dia');
    await userEvent.click(
      within(range).getByRole('combobox', { name: 'Fase de vida' }),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Todas' }, { timeout: 5000 }),
    );
    const first = screen.getByRole('group', { name: 'Campo 1' });
    await userEvent.type(
      within(first).getByRole('textbox', { name: 'Rótulo do campo' }),
      ' do cão',
    );
    const madeToOrder = screen.getByRole('checkbox', {
      name: 'Feito sob encomenda',
    });
    await userEvent.click(madeToOrder);
    await userEvent.click(madeToOrder);
    expect(
      screen.getByRole('checkbox', { name: 'Aceita devolução' }),
    ).not.toBeChecked();
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload()).toMatchObject({
      madeToOrder: false,
      returnable: false,
      dosage: [expect.objectContaining({ lifeStage: '' })],
      personalization: [
        { label: 'Nome do cão', maxLength: '10', required: true },
        { label: 'Data', maxLength: '8', required: false },
      ],
    });
  });

  it('treats an unknown stored type as Outro', () => {
    renderForm(product({ productType: 'antigo' }));
    expect(
      screen.queryByRole('combobox', { name: 'Tipo de alimento' }),
    ).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Composição' })).toBeNull();
  });

  it('saves the product on the version a variant dialog left', async () => {
    vi.mocked(saveVariantAction).mockResolvedValueOnce({
      ok: true,
      version: 7,
    });
    save.mockResolvedValueOnce({ ok: true, version: 8 });
    renderForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Tamanho: M' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'menuitem',
        { name: 'Editar' },
        { timeout: 5000 },
      ),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Salvar variante' }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload()).toMatchObject({ version: 7 });
  });

  it('moves to the next field on Enter instead of saving', async () => {
    renderForm();
    await userEvent.click(textbox('Nome'));
    await userEvent.keyboard('{Enter}');
    expect(textbox('Endereço')).toHaveFocus();
    expect(save).not.toHaveBeenCalled();
  });

  it('cancels back to the listing without saving', () => {
    renderForm();
    expect(screen.getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/admin/catalogo',
    );
    expect(
      screen.queryByRole('button', { name: 'Duplicar produto' }),
    ).toBeNull();
  });

  it('creates a brand in place and saves it on the product', async () => {
    vi.mocked(saveBrandAction).mockResolvedValueOnce({ ok: true, id: 'b9' });
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: 'Nova marca' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nova marca' });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Trilha',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar marca' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Nova marca' })).toBeNull(),
    );
    expect(save).not.toHaveBeenCalled();
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload()).toMatchObject({ brandId: 'b9' });
  });

  it('creates a category in place', async () => {
    vi.mocked(saveCategoryAction).mockResolvedValueOnce({ ok: true, id: 'c9' });
    renderForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Nova categoria' }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Nova categoria',
    });
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Nome' }),
      'Camas',
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar categoria' }),
    );
    expect(await screen.findByText('Categoria criada')).toBeVisible();
    expect(
      screen.getByRole('combobox', { name: 'Categoria' }),
    ).toHaveTextContent('Camas');
  });

  it('shows the components of a kit and saves with their version', async () => {
    vi.mocked(removeComponentAction).mockResolvedValue({
      ok: true,
      version: 9,
    });
    save.mockResolvedValueOnce({ ok: true, version: 10 });
    renderForm(
      product(
        { productType: 'kit', facets: {} },
        {
          components: [
            {
              variantId: 'a1d70000-0000-4000-8000-000000000001',
              title: 'Bola',
              sku: 'BOLA',
              quantity: 1,
              available: true,
            },
          ],
        },
      ),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Ações de Bola' }),
    );
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Remover' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remover componente' }),
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    await saveForm();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(payload().version).toBe(9);

    // Leaving the kit type names the components as lost.
    await pick('Tipo', /^Outro/);
    expect(
      await screen.findByRole('dialog', { name: 'Mudar para Outro?' }),
    ).toHaveTextContent('Componentes do kit');
  });
});
