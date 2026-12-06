import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';

import { TextAreaField } from './text-area-field';

const meta = {
  title: 'Form/TextAreaField',
  component: TextAreaField,
  args: {
    label: 'Por que escolhemos',
    name: 'curatorNote',
    description:
      'Conte por que o produto entrou na loja, sem promessas de saúde.',
  },
  parameters: {
    docs: {
      description: {
        component:
          'Labeled multi-line text on Base UI Field. Used for long product texts such as the curator note, description and label composition. Interface text stays in pt-BR.',
      },
    },
  },
} satisfies Meta<typeof TextAreaField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', {
      name: 'Por que escolhemos',
    });
    await userEvent.type(field, 'Um ingrediente só, desidratado devagar.');
    await expect(field).toHaveValue('Um ingrediente só, desidratado devagar.');
  },
};

export const Filled: Story = {
  args: {
    defaultValue:
      'Escolhemos porque tem um ingrediente só e a textura agrada cães que mastigam forte.',
  },
};

export const Disabled: Story = {
  args: {
    defaultValue: 'Texto salvo.',
    disabled: true,
    disabledReason: 'Seu papel só pode ver o catálogo.',
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('textbox')).toBeDisabled();
  },
};

export const WithError: Story = {
  args: { error: 'Use até 1.000 caracteres.' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('textbox')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  },
};

export const Focused: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('textbox')).toHaveFocus();
  },
};
