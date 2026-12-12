import preview from '../../.storybook/preview';
import { expect, within } from 'storybook/test';

import { EmptyState } from './empty-state';

const meta = preview.meta({
  title: 'Feedback/EmptyState',
  component: EmptyState,
  args: { title: 'Cadastro em aprovação' },
  parameters: {
    docs: {
      description: {
        component:
          'Quiet block for an admin page that has nothing else to show. Interface text stays in pt-BR.',
      },
    },
  },
});

export const TitleOnly = meta.story({
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', {
        name: 'Cadastro em aprovação',
      }),
    ).toBeVisible();
  },
});

export const WithDetail = meta.story({
  args: {
    title: 'Cadastro em aprovação',
    children: 'Um administrador ainda precisa aprovar o seu acesso.',
  },
});
