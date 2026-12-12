import preview from '../../.storybook/preview';
import { expect, within } from 'storybook/test';

import { LocalDateTime } from './local-date-time';

const meta = preview.meta({
  title: 'Data Display/LocalDateTime',
  component: LocalDateTime,
  args: { value: '2026-06-01T12:00:00.000Z' },
});

export const Instant = meta.story({
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('time')).toHaveAttribute(
      'dateTime',
      '2026-06-01T12:00:00.000Z',
    );
  },
});

export const Empty = meta.story({
  args: { value: null },
});
