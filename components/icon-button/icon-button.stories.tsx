import preview from '../../.storybook/preview';
import type { StoryObj } from '@storybook/nextjs-vite';
import { expect, fn } from 'storybook/test';

import { Icon } from '../icon/icon';
import { IconButton } from './icon-button';

const onClick = fn();
const meta = preview.meta({
  title: 'Actions/IconButton',
  component: IconButton,
  args: { 'aria-label': 'Abrir menu', icon: <Icon name="menu" />, onClick },
  parameters: {
    docs: {
      description: {
        component:
          'A named, icon-only action. The default variant is outline, with a quiet border. Set variant="secondary" to remove the border, as in Card action menus. Both variants keep the same hover, press, focus and disabled behavior. Normal is 44px. Small is 36px and matches the admin header avatar. Supply an accessible label and a decorative icon. Use Button for actions that need a visible label.',
      },
    },
  },
});
type Story = StoryObj<typeof meta>;

export const Default = meta.story({
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Abrir menu' });
    await expect(button).toHaveStyle({ width: '44px', height: '44px' });
    await expect(button).toHaveStyle({
      borderTopWidth: '1px',
      borderTopStyle: 'solid',
    });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(onClick).toHaveBeenCalledOnce();
  },
});

/** Borderless treatment used by the Card action menu, with keyboard focus intact. */
export const Secondary = meta.story({
  args: { variant: 'secondary' },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Abrir menu' });
    await expect(button).toHaveStyle({
      width: '44px',
      height: '44px',
      borderTopWidth: '0px',
    });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveStyle({
      outlineStyle: 'solid',
      outlineWidth: '2px',
    });
    await userEvent.keyboard('{Enter}');
    await expect(onClick).toHaveBeenCalledOnce();
  },
});

export const SecondaryDisabled = meta.story({
  args: { variant: 'secondary', disabled: true },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Abrir menu' });
    await expect(button).toBeDisabled();
    await expect(button).toHaveStyle({ borderTopWidth: '0px' });
    await userEvent.click(button);
    await expect(onClick).not.toHaveBeenCalled();
  },
});

export const Small = meta.story({
  args: { size: 'small' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Abrir menu' }),
    ).toHaveStyle({
      width: '36px',
      height: '36px',
    });
  },
});

export const Disabled = meta.story({ args: { disabled: true } });

export const OnCafe = meta.story({
  args: {
    'aria-label': 'Fechar menu',
    size: 'small',
    icon: <Icon name="close" />,
  },
  decorators: [
    (Story) => (
      <div className="button-surface-dark" style={{ padding: 24 }}>
        <Story />
      </div>
    ),
  ],
});

/** Secondary also inherits the ink and focus colors of a dark surface. */
export const SecondaryOnCafe = meta.story({
  ...OnCafe.input,
  args: { ...OnCafe.input.args, variant: 'secondary' },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Fechar menu' });
    await expect(button).toHaveStyle({
      width: '36px',
      height: '36px',
      borderTopWidth: '0px',
    });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveStyle({ outlineColor: 'rgb(247, 239, 230)' });
    await userEvent.keyboard('{Enter}');
    await expect(onClick).toHaveBeenCalledOnce();
  },
});
