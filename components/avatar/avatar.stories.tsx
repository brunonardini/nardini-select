import preview from '../../.storybook/preview';
import { expect, within } from 'storybook/test';

import { Avatar } from './avatar';

const meta = preview.meta({
  title: 'Data Display/Avatar',
  component: Avatar,
  args: { name: 'Ana Silva' },
});

export const Initials = meta.story({
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('AS')).toBeVisible();
  },
});

export const Photo = meta.story({
  args: { src: '/images/admin-sign-in-mobile.webp' },
});
