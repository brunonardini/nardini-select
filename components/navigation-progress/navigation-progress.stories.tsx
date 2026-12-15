import { expect } from 'storybook/test';

import preview from '../../.storybook/preview';
import { NavigationProgress } from './navigation-progress';

const bar = () => document.querySelector('[data-navigation-progress]');

const meta = preview.meta({
  title: 'Feedback/NavigationProgress',
  component: NavigationProgress,
  args: { pending: true },
  parameters: {
    docs: {
      description: {
        component:
          'Thin Terracota bar at the top of the viewport while an Admin page loads. `NavigationProvider` (in the Admin layout) renders it and `useNavigation` gives `push`, `replace` and `refresh` that report their wait. It appears after 100ms and is announced after one second. It shows activity, never an estimate. With reduced motion, the bar pulses in place.',
      },
    },
  },
  render: (args) => (
    <>
      <p>A página atual continua disponível durante a espera.</p>
      <NavigationProgress {...args} />
    </>
  ),
});

/** A wait long enough to be seen and announced. */
export const Waiting = meta.story({
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText('Carregando página…', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    await expect(bar()).toHaveAttribute('aria-hidden', 'true');
  },
});

export const WaitingOnMobile = meta.story({
  globals: { viewport: { value: 'mobile' } },
});

/** Nothing is pending, so nothing shows. */
export const Idle = meta.story({
  args: { pending: false },
  play: async ({ canvas }) => {
    await expect(bar()).not.toBeInTheDocument();
    await expect(
      canvas.queryByText('Carregando página…'),
    ).not.toBeInTheDocument();
  },
});
