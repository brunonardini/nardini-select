import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';

import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';

import { TextField } from './text-field';

const meta = {
  title: 'Form/TextField',
  component: TextField,
  args: { label: 'Nome completo', name: 'full_name' },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('textbox', { name: 'Nome completo' }),
    ).toBeVisible();
  },
};

export const WithError: Story = {
  args: { error: 'Informe o nome completo.', defaultValue: '' },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', {
      name: 'Nome completo',
    });
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription('Informe o nome completo.');
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'Ana' },
};

export const LeadingIcon: Story = {
  args: {
    label: 'Buscar por nome ou e-mail',
    name: 'search',
    type: 'search',
    placeholder: 'Buscar por nome ou e-mail',
    leadingIcon: <Icon name="search" />,
  },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('searchbox', {
      name: 'Buscar por nome ou e-mail',
    });
    await userEvent.type(input, 'Ana');
    await expect(input).toHaveValue('Ana');
  },
};

export const DisabledWithReason: Story = {
  args: {
    disabled: true,
    defaultValue: 'Ana Silva',
    disabledReason: 'Um usuário anonimizado não pode ser alterado.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('textbox', { name: 'Nome completo' }),
    ).toHaveAccessibleDescription(
      'Um usuário anonimizado não pode ser alterado.',
    );
  },
};

/** An IconButton beside the input stays aligned with it, even with a hint below. */
export const WithAction: Story = {
  args: {
    label: 'Opção 1',
    defaultValue: 'Tamanho',
    description: 'Por exemplo Tamanho, Embalagem ou Cor.',
    action: (
      <IconButton
        aria-label="Remover opção 1"
        title="Remover opção 1"
        icon={<Icon name="trash" />}
      />
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Opção 1' });
    const action = canvas.getByRole('button', { name: 'Remover opção 1' });
    const inputBox = input.getBoundingClientRect();
    const actionBox = action.getBoundingClientRect();
    await expect(
      Math.abs(
        inputBox.top +
          inputBox.height / 2 -
          (actionBox.top + actionBox.height / 2),
      ),
    ).toBeLessThan(2);
  },
};
