import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { PriceField } from './price-field';

const meta = {
  title: 'Form/PriceField',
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
          'Base UI NumberField for a price in reais, formatted in pt-BR. The form receives whole centavos through a hidden input. Used by the variant dialog and, later, pricing. Interface text stays in pt-BR.',
      },
    },
  },
} satisfies Meta<typeof PriceField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', { name: 'Preço' });
    await userEvent.type(input, '89,9');
    await userEvent.tab();
    await expect(args.onValueChange).toHaveBeenLastCalledWith(8990);
  },
};

export const WithValue: Story = {
  args: { defaultValue: 12990, description: 'Preço de venda da variante.' },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole<HTMLInputElement>('textbox', {
      name: 'Preço',
    });
    // Intl puts a no-break space between the symbol and the number.
    await expect(input.value).toMatch(/^R\$\s129,90$/);
  },
};

export const Disabled: Story = {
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
};

export const WithError: Story = {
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
};

export const Focused: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('textbox', { name: 'Preço' }),
    ).toHaveFocus();
  },
};
