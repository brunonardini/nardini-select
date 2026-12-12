import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/toast/toast';

import { removeVariantAction, saveVariantAction } from '../actions';
import { PRODUCT_ID, SIZE_ID, variant } from './fixtures';
import { VariantsSection } from './variants-section';

vi.mock('../actions', () => ({
  saveVariantAction: vi.fn(),
  removeVariantAction: vi.fn(),
}));

const save = vi.mocked(saveVariantAction);
const remove = vi.mocked(removeVariantAction);
const onSaved = vi.fn();

function renderSection(
  props: Partial<Parameters<typeof VariantsSection>[0]> = {},
) {
  render(
    <ToastProvider>
      <main>
        <VariantsSection
          productId={PRODUCT_ID}
          version={4}
          productType="vestivel"
          savedType="vestivel"
          options={[{ id: SIZE_ID, name: 'Tamanho' }]}
          optionsChanged={false}
          variants={[
            variant(),
            variant({ isActive: false, sku: '', priceCents: null }, 'v2'),
          ]}
          canRemove
          canEdit
          onSaved={onSaved}
          {...props}
        />
      </main>
    </ToastProvider>,
  );
}

const textbox = (name: string) => screen.getByRole('textbox', { name });

async function menu(index: number, item: string) {
  await userEvent.click(
    screen.getAllByRole('button', { name: 'Ações de Tamanho: M' })[index]!,
  );
  await userEvent.click(
    await screen.findByRole('menuitem', { name: item }, { timeout: 5000 }),
  );
}

describe('VariantsSection', { timeout: 30_000 }, () => {
  beforeEach(() => {
    save.mockReset();
    remove.mockReset();
    onSaved.mockReset();
  });

  it('keeps a kit to one variant', () => {
    renderSection({
      productType: 'kit',
      savedType: 'kit',
      variants: [variant()],
    });
    expect(screen.getByText(/Um kit tem uma variante só/)).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Nova variante' }),
    ).toBeDisabled();
  });

  it('lists variants with SKU, price and state', () => {
    renderSection();
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('BOLA-M');
    expect(first).toHaveTextContent('Ativa');
    expect(first).toHaveTextContent(/R\$\s59,90/);
    expect(second).toHaveTextContent('Sem SKU');
    expect(second).toHaveTextContent('Sem preço');
    expect(second).toHaveTextContent('Inativa');
  });

  it('adds a wearable variant with body measurements', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 5 });
    renderSection({ variants: [] });
    expect(screen.getByText('Nenhuma variante cadastrada.')).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Nova variante' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Nova variante' });
    expect(
      within(dialog).getByText('Obrigatório com a opção Tamanho.'),
    ).toBeVisible();
    await userEvent.type(textbox('Tamanho'), 'G');
    await userEvent.type(textbox('SKU'), 'ph-g');
    await userEvent.type(
      textbox('Código de barras (GTIN/EAN)'),
      '7891000315507',
    );
    await userEvent.type(textbox('Preço'), '129,90');
    await userEvent.clear(textbox('Unidades por embalagem'));
    await userEvent.type(textbox('Unidades por embalagem'), '2');
    await userEvent.type(textbox('Conteúdo líquido por unidade'), '500');
    await userEvent.click(
      within(dialog).getByRole('combobox', { name: 'Unidade do conteúdo' }),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'gramas' }, { timeout: 5000 }),
    );
    await userEvent.type(textbox('Peso do cão a partir de (kg)'), '25');
    await userEvent.type(textbox('Peso do cão até (kg)'), '45');
    await userEvent.type(textbox('Comprimento (cm)'), '30');
    await userEvent.type(textbox('Largura (cm)'), '20');
    await userEvent.type(textbox('Altura (cm)'), '5');
    await userEvent.type(textbox('Capacidade (ml)'), '900');
    await userEvent.type(textbox('Peso para envio (g)'), '250');
    await userEvent.type(textbox('Caixa: comprimento (mm)'), '300');
    await userEvent.type(textbox('Caixa: largura (mm)'), '200');
    await userEvent.type(textbox('Caixa: altura (mm)'), '60');
    await userEvent.type(textbox('Pescoço a partir de (cm)'), '40');
    await userEvent.type(textbox('Pescoço até (cm)'), '50');
    await userEvent.type(textbox('Tórax a partir de (cm)'), '60');
    await userEvent.type(textbox('Tórax até (cm)'), '80');
    await userEvent.type(textbox('Dorso a partir de (cm)'), '40');
    await userEvent.type(textbox('Dorso até (cm)'), '55');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Variante ativa' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar variante' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(5));
    expect(save.mock.calls[0]![0]).toEqual({
      productId: PRODUCT_ID,
      version: 4,
      variantId: null,
      optionValues: { [SIZE_ID]: 'G' },
      sku: 'ph-g',
      gtin: '7891000315507',
      priceCents: 12990,
      unitsPerPack: '2',
      netContent: '500',
      netContentUnit: 'g',
      dogWeightMinKg: '25',
      dogWeightMaxKg: '45',
      lengthCm: '30',
      widthCm: '20',
      heightCm: '5',
      capacityMl: '900',
      shippingWeightG: '250',
      boxLengthMm: '300',
      boxWidthMm: '200',
      boxHeightMm: '60',
      isActive: false,
      fit: {
        neckMinCm: '40',
        neckMaxCm: '50',
        chestMinCm: '60',
        chestMaxCm: '80',
        backMinCm: '40',
        backMaxCm: '55',
      },
    });
    expect(await screen.findByText('Variante salva')).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Nova variante' })).toBeNull();
  });

  it('edits a variant and clears the content unit', async () => {
    save.mockResolvedValueOnce({ ok: true, version: 6 });
    renderSection({
      variants: [variant({ netContent: '1', netContentUnit: 'ml' })],
      productType: 'brinquedo',
      savedType: 'brinquedo',
    });
    await menu(0, 'Editar');
    const dialog = await screen.findByRole('dialog', {
      name: 'Editar variante',
    });
    expect(
      within(dialog).queryByRole('textbox', { name: 'Pescoço até (cm)' }),
    ).toBeNull();
    await userEvent.click(
      within(dialog).getByRole('combobox', { name: 'Unidade do conteúdo' }),
    );
    await userEvent.click(
      await screen.findByRole(
        'option',
        { name: 'Não informada' },
        { timeout: 5000 },
      ),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Salvar variante' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(6));
    expect(save.mock.calls[0]![0]).toMatchObject({
      variantId: 'v1',
      netContentUnit: '',
    });
  });

  it('leaves a newer option empty and the dog weight optional without size', async () => {
    renderSection({
      options: [{ id: 'cor', name: 'Cor' }],
      variants: [variant()],
    });
    await menu(0, 'Editar');
    const dialog = await screen.findByRole('dialog', {
      name: 'Editar variante',
    });
    expect(within(dialog).getByRole('textbox', { name: 'Cor' })).toHaveValue(
      '',
    );
    expect(
      within(dialog).queryByText('Obrigatório com a opção Tamanho.'),
    ).toBeNull();
  });

  it('shows field and form errors in the dialog', async () => {
    save
      .mockResolvedValueOnce({
        ok: false,
        errors: {
          optionValues: 'Já existe uma variante com estas opções.',
          sku: 'Este SKU já está em uso.',
          [`optionValues.${SIZE_ID}`]: 'Informe Tamanho com até 60 caracteres.',
          'fit.neckMaxCm': 'O máximo vem depois do mínimo.',
        },
      })
      .mockRejectedValueOnce(new Error('offline'));
    renderSection();
    await menu(0, 'Duplicar');
    const dialog = await screen.findByRole('dialog', {
      name: 'Duplicar variante',
    });
    expect(textbox('SKU')).toHaveValue('');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar variante' }),
    );
    expect(
      await screen.findByText('Já existe uma variante com estas opções.'),
    ).toBeVisible();
    expect(textbox('SKU')).toHaveAccessibleDescription(
      'Este SKU já está em uso.',
    );
    expect(textbox('Pescoço até (cm)')).toHaveAccessibleDescription(
      'O máximo vem depois do mínimo.',
    );
    expect(save.mock.calls[0]![0]).toMatchObject({
      variantId: null,
      sku: '',
      gtin: '',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Salvar variante' }),
    );
    expect(
      await screen.findByText('Não foi possível salvar. Tente novamente.'),
    ).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('removes a variant of a draft after confirmation', async () => {
    remove.mockResolvedValueOnce({ ok: true, version: 7 });
    renderSection();
    await menu(0, 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir variante' }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(7));
    expect(remove).toHaveBeenCalledWith({
      productId: PRODUCT_ID,
      version: 4,
      variantId: 'v1',
    });
    expect(await screen.findByText('Variante excluída')).toBeVisible();
  });

  it.each([
    [
      'a refusal',
      { ok: false as const, errors: { form: 'Variante não encontrada.' } },
      'Variante não encontrada.',
    ],
    [
      'a refusal without a message',
      { ok: false as const, errors: {} },
      'Tente novamente.',
    ],
    ['a failure', new Error('offline'), 'Tente novamente.'],
  ])('reports %s when removing', async (_name, outcome, text) => {
    if (outcome instanceof Error) remove.mockRejectedValueOnce(outcome);
    else remove.mockResolvedValueOnce(outcome);
    renderSection();
    await menu(0, 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Excluir variante' }),
    );
    expect(await screen.findByText(text)).toBeVisible();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('closes the remove confirmation on cancel', async () => {
    renderSection();
    await menu(0, 'Excluir');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(remove).not.toHaveBeenCalled();
  });

  it('keeps variants of a product that was active, and waits for unsaved options', async () => {
    renderSection({ canRemove: false, optionsChanged: true });
    expect(
      screen.getByText(
        'Salve as alterações de tipo e opções antes de editar as variantes.',
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Nova variante' }),
    ).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: 'Ações de Tamanho: M' }),
    ).toBeNull();
  });

  it('offers no remove once the product was active', async () => {
    renderSection({ canRemove: false });
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Ações de Tamanho: M' })[0]!,
    );
    expect(
      await screen.findByRole(
        'menuitem',
        { name: 'Editar' },
        { timeout: 5000 },
      ),
    ).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: 'Excluir' })).toBeNull();
  });
});
