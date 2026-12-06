import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';

import { ChecklistPanel } from './checklist-panel';

const meta = {
  title: 'Feedback/ChecklistPanel',
  component: ChecklistPanel,
  args: {
    title: 'Pendências para publicar',
    doneText: 'Nada pendente. O produto pode ser ativado.',
    items: [
      { key: 'note', label: 'Por que escolhemos', href: '#curator-note' },
      {
        key: 'variant',
        label: 'Uma variante ativa com SKU e preço',
        href: '#variants',
      },
      {
        key: 'image',
        label: 'Uma imagem com texto alternativo',
        href: '#images',
      },
    ],
  },
  parameters: {
    docs: {
      description: {
        component:
          'List of pending items, each a link to the field that resolves it. Used by the publication panel and by the message that refuses a change to an active product. Interface text stays in pt-BR.',
      },
    },
  },
} satisfies Meta<typeof ChecklistPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pending: Story = {
  args: { description: 'Resolva os itens abaixo para ativar o produto.' },
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement).getByRole('region', {
      name: 'Pendências para publicar',
    });
    await expect(within(panel).getAllByRole('link')).toHaveLength(3);
  },
};

export const Done: Story = {
  args: { items: [] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        'Nada pendente. O produto pode ser ativado.',
      ),
    ).toBeVisible();
  },
};

export const Focused: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('link', { name: 'Por que escolhemos' }),
    ).toHaveFocus();
  },
};
