import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import { SelectField } from './select';

const options = [
  { value: 'none', label: 'Sem papel' },
  { value: 'estoque', label: 'Estoque' },
];

const meta = {
  title: 'Form/Select',
  component: SelectField,
  args: {
    label: 'Papel',
    name: 'role_id',
    defaultValue: 'none',
    options,
  },
} satisfies Meta<typeof SelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const combobox = within(canvasElement).getByRole('combobox', {
      name: 'Papel',
    });
    await userEvent.click(combobox);
    if (combobox.getAttribute('aria-expanded') !== 'true') {
      combobox.focus();
      await userEvent.keyboard('{ArrowDown}');
    }
    const option = within(document.body).getByRole('option', {
      name: 'Estoque',
    });
    await expect(option).toBeInTheDocument();
    await userEvent.click(option);
    await expect(combobox).toHaveTextContent('Estoque');
  },
};

/** A choice that applies at once, like the page size of a listing. */
export const AppliesOnChange: Story = {
  args: {
    label: 'Por página',
    name: 'por_pagina',
    defaultValue: '6',
    options: ['3', '6', '12', '24'].map((value) => ({ value, label: value })),
    onValueChange: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const combobox = within(canvasElement).getByRole('combobox', {
      name: 'Por página',
    });
    await userEvent.click(combobox);
    if (combobox.getAttribute('aria-expanded') !== 'true') {
      combobox.focus();
      await userEvent.keyboard('{ArrowDown}');
    }
    await userEvent.click(
      within(document.body).getByRole('option', { name: '12' }),
    );
    await expect(args.onValueChange).toHaveBeenCalledWith('12');
  },
};

export const WithError: Story = {
  args: {
    defaultValue: '',
    error: 'Escolha um papel para a pessoa.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription('Escolha um papel para a pessoa.');
  },
};

export const DisabledWithReason: Story = {
  args: {
    disabled: true,
    disabledReason: 'Você não pode alterar o próprio acesso.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('combobox', { name: 'Papel' }),
    ).toHaveAccessibleDescription('Você não pode alterar o próprio acesso.');
  },
};

/** An IconButton beside the trigger, for creating a related record in place. */
export const WithAction: Story = {
  args: {
    action: (
      <IconButton
        aria-label="Nova opção"
        title="Nova opção"
        icon={<Icon name="plus" />}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('combobox');
    const action = canvas.getByRole('button', { name: 'Nova opção' });
    const triggerBox = trigger.getBoundingClientRect();
    const actionBox = action.getBoundingClientRect();
    await expect(
      Math.abs(
        triggerBox.top +
          triggerBox.height / 2 -
          (actionBox.top + actionBox.height / 2),
      ),
    ).toBeLessThan(2);
  },
};
