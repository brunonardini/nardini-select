import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { MultiCheckboxField } from './multi-checkbox-field';

const options = [
  {
    value: 'catalog.view',
    label: 'Ver o catálogo',
    description: 'Abre a listagem e os produtos, sem alterar nada.',
  },
  {
    value: 'catalog.edit',
    label: 'Editar o catálogo',
    description:
      'Cria e altera produtos, variantes, imagens, kits, categorias e marcas.',
  },
  {
    value: 'catalog.publish',
    label: 'Publicar produtos',
    description: 'Ativa, arquiva e restaura produtos e exclui rascunhos.',
  },
];

const meta = {
  title: 'Form/MultiCheckboxField',
  component: MultiCheckboxField,
  args: {
    legend: 'Catálogo',
    name: 'permissions',
    options,
    onValueChange: fn(),
  },
  parameters: {
    docs: {
      description: {
        component:
          'A labeled group of Base UI checkboxes (Field, Fieldset, CheckboxGroup, Checkbox) that submits every ticked value under one name. Used for role permissions and, later, multi-value product facets. Interface text stays in pt-BR.',
      },
    },
  },
} satisfies Meta<typeof MultiCheckboxField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('group', { name: 'Catálogo' }),
    ).toBeInTheDocument();
    for (const checkbox of canvas.getAllByRole('checkbox')) {
      await expect(checkbox).not.toBeChecked();
    }
  },
};

export const SomeTicked: Story = {
  args: { defaultValue: ['catalog.view', 'catalog.edit'] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const publish = canvas.getByRole('checkbox', { name: 'Publicar produtos' });
    await expect(publish).not.toBeChecked();
    await userEvent.click(publish);
    await expect(publish).toBeChecked();
    await expect(args.onValueChange).toHaveBeenCalled();
  },
};

/** Options without descriptions, like a short facet list. */
export const LabelsOnly: Story = {
  args: {
    legend: 'Porte',
    name: 'porte',
    options: [
      { value: 'mini', label: 'Mini (até 5 kg)' },
      { value: 'pequeno', label: 'Pequeno (acima de 5 até 10 kg)' },
      { value: 'medio', label: 'Médio (acima de 10 até 25 kg)' },
    ],
  },
};

export const Disabled: Story = {
  args: {
    value: options.map((option) => option.value),
    disabled: true,
    disabledReason: 'O papel admin tem todas as permissões.',
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const checkbox = canvas.getByRole('checkbox', { name: 'Ver o catálogo' });
    await expect(checkbox).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(checkbox);
    await expect(args.onValueChange).not.toHaveBeenCalled();
    await expect(
      canvas.getByText('O papel admin tem todas as permissões.'),
    ).toBeVisible();
  },
};

export const WithError: Story = {
  args: {
    legend: 'Porte',
    name: 'porte',
    options: [
      { value: 'mini', label: 'Mini (até 5 kg)' },
      { value: 'pequeno', label: 'Pequeno (acima de 5 até 10 kg)' },
    ],
    error: 'Escolha ao menos um porte.',
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Escolha ao menos um porte.'),
    ).toBeVisible();
  },
};

export const Focused: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('checkbox', { name: 'Ver o catálogo' }),
    ).toHaveFocus();
  },
};
