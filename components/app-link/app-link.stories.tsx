import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { AppLink } from './app-link';

const meta = preview.meta({
  title: 'Navigation/AppLink',
  component: AppLink,
  args: { href: '/admin/catalogo', children: 'Produtos' },
  parameters: {
    docs: {
      description: {
        component:
          'Link between pages of the app, without styles of its own. Under a `NavigationProvider`, the progress bar follows the navigation. Elsewhere it is a plain `next/link`. Use it instead of `next/link` in the Admin and in shared components; `Button` with an Admin `href` already does.',
      },
    },
  },
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'Produtos' }),
    ).toHaveAttribute('href', '/admin/catalogo');
  },
});

export const Focused = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Produtos' })).toHaveFocus();
  },
});
