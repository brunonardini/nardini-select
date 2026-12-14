import { expect, fn } from 'storybook/test';

import preview from '../../.storybook/preview';
import { NavigationContext } from '../navigation-progress/navigation-context';
import { AppLink } from './app-link';

const navigation = { push: fn(), replace: fn(), refresh: fn() };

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

/** The provider receives the navigation, so the bar can follow it. */
export const WithProgress = meta.story({
  decorators: [
    (Story) => (
      <NavigationContext value={navigation}>
        <Story />
      </NavigationContext>
    ),
  ],
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'Produtos' });
    await userEvent.tab();
    await expect(link).toHaveFocus();
    await userEvent.click(link);
    await expect(navigation.push).toHaveBeenCalledWith('/admin/catalogo', {
      scroll: undefined,
    });
  },
});

/** Outside the Admin there is no provider. */
export const WithoutProgress = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('link', { name: 'Produtos' }),
    ).toHaveAttribute('href', '/admin/catalogo');
  },
});
