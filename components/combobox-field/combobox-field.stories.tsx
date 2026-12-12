import preview from '../../.storybook/preview';
import { expect, fn, screen } from 'storybook/test';

import { enterToNextField } from '@/components/form-actions/enter-to-next';
import { TextField } from '@/components/text-field/text-field';

import { ComboboxField } from './combobox-field';

const options = [
  { value: 'v1', label: 'Bolinha de borracha · Tamanho: P' },
  { value: 'v2', label: 'Bolinha de borracha · Tamanho: M' },
  { value: 'v3', label: 'Coleira de couro · Tamanho: G' },
  { value: 'v4', label: 'Comedouro de cerâmica' },
  { value: 'v5', label: 'Guia de adestramento de 5 metros' },
  { value: 'v6', label: 'Peitoral Trilha · Tamanho: M · Cor: Café' },
  { value: 'v7', label: 'Petisco de maçã · Embalagem: 100 g' },
  { value: 'v8', label: 'Shampoo neutro' },
];

const meta = preview.meta({
  title: 'Forms/ComboboxField',
  component: ComboboxField,
  args: {
    label: 'Produto',
    name: 'variantId',
    options,
    onValueChange: fn(),
  },
});

export const Empty = meta.story();

export const WithChoice = meta.story({
  args: { defaultValue: 'v4' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('combobox', { name: 'Produto' })).toHaveValue(
      'Comedouro de cerâmica',
    );
  },
});

export const Open = meta.story({
  args: { defaultValue: 'v4' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Produto' }));
    await expect(await screen.findAllByRole('option')).toHaveLength(8);
    await expect(
      screen.getByRole('option', { name: 'Comedouro de cerâmica' }),
    ).toHaveAttribute('aria-selected', 'true');
  },
});

/** Accents and case do not matter while typing. */
export const Filtered = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Produto' }),
      'MACA',
    );
    await expect(
      await screen.findByRole('option', { name: /Petisco de maçã/ }),
    ).toBeInTheDocument();
    await expect(screen.getAllByRole('option')).toHaveLength(1);
  },
});

export const NoMatch = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Produto' }),
      'aquário',
    );
    await expect(
      await screen.findByText('Nenhum resultado encontrado'),
    ).toBeInTheDocument();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});

/** The first Enter chooses the option, the second moves to the next field. */
export const EnterInAForm = meta.story({
  render: (args) => (
    <form onKeyDown={enterToNextField}>
      <ComboboxField {...args} />
      <TextField label="Quantidade" name="quantity" />
    </form>
  ),
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole('combobox', { name: 'Produto' });
    await userEvent.type(input, 'coleira');
    await screen.findByRole('option', { name: /Coleira de couro/ });
    await userEvent.keyboard('{Enter}');
    await expect(args.onValueChange).toHaveBeenLastCalledWith('v3');
    await expect(input).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(
      canvas.getByRole('textbox', { name: 'Quantidade' }),
    ).toHaveFocus();
  },
});

export const WithDescription = meta.story({
  args: { description: 'Só aparecem variantes ativas.' },
});

export const WithError = meta.story({
  args: { error: 'Escolha um produto.' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('combobox', { name: 'Produto' }),
    ).toHaveAccessibleDescription('Escolha um produto.');
  },
});

export const DisabledWithReason = meta.story({
  args: {
    defaultValue: 'v4',
    disabled: true,
    disabledReason: 'A compra já foi recebida.',
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox', { name: 'Produto' });
    await expect(input).toBeDisabled();
    await expect(input).toHaveAccessibleDescription(
      'A compra já foi recebida.',
    );
  },
});

export const Mobile = meta.story({
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Produto' }),
      'tamanho',
    );
    await expect(await screen.findAllByRole('option')).toHaveLength(4);
  },
});
