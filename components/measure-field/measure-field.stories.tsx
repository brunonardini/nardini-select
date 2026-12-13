import { useState } from 'react';

import preview from '../../.storybook/preview';
import { expect, fn } from 'storybook/test';

import { MeasureField } from './measure-field';

const meta = preview.meta({
  title: 'Forms/MeasureField',
  component: MeasureField,
  args: {
    label: 'Largura',
    unit: 'cm',
    decimals: 1,
    value: '',
    onValueChange: fn(),
  },
  render: function Controlled({ value, onValueChange, ...args }) {
    const [current, setCurrent] = useState(value);
    return (
      <MeasureField
        {...args}
        value={current}
        onValueChange={(next) => {
          setCurrent(next);
          onValueChange(next);
        }}
      />
    );
  },
});

export const Empty = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Largura (cm)' });
    await userEvent.type(input, '12.57 cm');
    await expect(input).toHaveValue('12,5');
    await expect(args.onValueChange).toHaveBeenLastCalledWith('12,5');
  },
});

export const WithValue = meta.story({
  args: { label: 'Peso do cão até', unit: 'kg', value: '4,5' },
});

/** Grams, milliliters and millimeters take whole numbers. */
export const WholeNumber = meta.story({
  args: { label: 'Peso para envio', unit: 'g', decimals: 0 },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox', { name: 'Peso para envio (g)' });
    await userEvent.type(input, '2a50');
    await expect(input).toHaveValue('250');
  },
});

export const WithError = meta.story({
  args: { value: '1200', error: 'Informe até 1.000 cm, com 1 casa decimal.' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('textbox', { name: 'Largura (cm)' }),
    ).toHaveAccessibleDescription('Informe até 1.000 cm, com 1 casa decimal.');
  },
});

export const Disabled = meta.story({
  args: {
    value: '20',
    disabled: true,
    disabledReason: 'Seu papel só pode ver o catálogo.',
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('textbox', { name: 'Largura (cm)' }),
    ).toBeDisabled();
  },
});

export const Focused = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(
      canvas.getByRole('textbox', { name: 'Largura (cm)' }),
    ).toHaveFocus();
  },
});
