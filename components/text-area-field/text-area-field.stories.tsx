import preview from '../../.storybook/preview';
import { expect, userEvent, within } from 'storybook/test';

import { TextAreaField } from './text-area-field';

const meta = preview.meta({
  title: 'Forms/TextAreaField',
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
});

export const Empty = meta.story({
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', {
      name: 'Por que escolhemos',
    });
    // Starts three lines tall, even when empty.
    const lineHeight = parseFloat(getComputedStyle(field).lineHeight);
    await expect(field.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      lineHeight * 3,
    );
    await userEvent.type(field, 'Um ingrediente só, desidratado devagar.');
    await expect(field).toHaveValue('Um ingrediente só, desidratado devagar.');
  },
});

/** Long text grows the field past its three starting lines. */
export const Filled = meta.story({
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox');
    const lineHeight = parseFloat(getComputedStyle(field).lineHeight);
    await expect(field.getBoundingClientRect().height).toBeGreaterThan(
      lineHeight * 3,
    );
  },
  args: {
    defaultValue:
      'Escolhemos porque tem um ingrediente só e a textura agrada cães que mastigam forte.\nO petisco é desidratado devagar, sem conservantes.\nA embalagem fecha bem e rende cerca de trinta dias.\nIndicado para adestramento.',
  },
});

export const Disabled = meta.story({
  args: {
    defaultValue: 'Texto salvo.',
    disabled: true,
    disabledReason: 'Seu papel só pode ver o catálogo.',
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('textbox')).toBeDisabled();
  },
});

export const WithError = meta.story({
  args: { error: 'Use até 1.000 caracteres.' },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('textbox')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  },
});

export const Focused = meta.story({
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('textbox')).toHaveFocus();
  },
});
