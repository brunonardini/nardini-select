import preview from '../../.storybook/preview';
import { expect, fn, userEvent, within } from 'storybook/test';

import { PriceField } from './price-field';

const meta = preview.meta({
  title: 'Forms/PriceField',
  component: PriceField,
  args: {
    label: 'Preço',
    name: 'price_cents',
    onValueChange: fn(),
  },
  parameters: {
    docs: {
      description: {
        component:
          'Base UI NumberField for a price in reais, formatted in pt-BR. The form receives whole centavos through a hidden input. Used for variant prices and for purchase costs, freight and discount, which also accept zero (`minCents`). Interface text stays in pt-BR.',
      },
    },
  },
});

export const Empty = meta.story({
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', { name: 'Preço' });
    await userEvent.type(input, '89,9');
    await userEvent.tab();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(8990);
  },
});

export const WithValue = meta.story({
  args: { defaultValue: 12990, description: 'Preço de venda da variante.' },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole<HTMLInputElement>('textbox', {
      name: 'Preço',
    });
    // Intl puts a no-break space between the symbol and the number.
    await expect(input.value).toMatch(/^R\$\s129,90$/);
  },
});

/** A cost can be zero, as for a bonus item. */
export const ZeroAllowed = meta.story({
  args: { label: 'Custo unitário', minCents: 0 },
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole<HTMLInputElement>('textbox', {
      name: 'Custo unitário',
    });
    await userEvent.type(input, '0');
    await userEvent.tab();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(0);
    await expect(input.value).toMatch(/^R\$\s0,00$/);
  },
});

export const Disabled = meta.story({
  args: {
    defaultValue: 4500,
    disabled: true,
    disabledReason: 'Seu papel só pode ver o catálogo.',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('textbox', { name: 'Preço' })).toBeDisabled();
    await expect(
      canvas.getByText('Seu papel só pode ver o catálogo.'),
    ).toBeVisible();
  },
});

export const WithError = meta.story({
  args: { error: 'Informe um preço maior que zero.' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('textbox', { name: 'Preço' }),
    ).toHaveAttribute('aria-invalid', 'true');
    await expect(
      canvas.getByText('Informe um preço maior que zero.'),
    ).toBeVisible();
  },
});

export const Focused = meta.story({
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('textbox', { name: 'Preço' }),
    ).toHaveFocus();
  },
});
