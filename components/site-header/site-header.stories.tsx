import preview from '../../.storybook/preview';
import { expect, userEvent, within } from 'storybook/test';
import { SiteHeader } from './site-header';

const meta = preview.meta({
  title: 'Storefront/SiteHeader',
  component: SiteHeader,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Logo and main navigation (Base UI `NavigationMenu`). Above 760px the links show inline; up to 760px a toggle opens them in a panel under the header. Escape, a click outside, or choosing a link closes it.',
      },
    },
  },
});

const openMenu = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const toggle = canvas.getByRole('button', { name: 'Abrir menu' });
  await userEvent.click(toggle);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(
    await canvas.findByRole('link', { name: 'Nossa seleção' }),
  ).toBeVisible();
  return toggle;
};

export const Desktop = meta.story({
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'A marca' })).toBeVisible();
    await expect(
      canvas.queryByRole('button', { name: 'Abrir menu' }),
    ).not.toBeInTheDocument();
  },
});

/** Keyboard focus on the first navigation link. */
export const DesktopFocused = meta.story({
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('link', { name: 'A marca' }),
    ).toHaveFocus();
  },
});

export const NarrowDesktop = meta.story({
  globals: { viewport: { value: 'narrowDesktop' } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('link', { name: 'A marca' }),
    ).toBeVisible();
  },
});

export const MobileMenuClosed = meta.story({
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', {
      name: 'Abrir menu',
    });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  },
});

export const MobileMenuOpen = meta.story({
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
});

/** Escape closes the menu and puts focus back on the toggle. */
export const MobileMenuClosedWithEscape = meta.story({
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvasElement }) => {
    const toggle = await openMenu(canvasElement);
    await userEvent.keyboard('{Escape}');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveFocus();
  },
});
