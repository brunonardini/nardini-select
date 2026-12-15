import { expect, fn } from 'storybook/test';

import preview from '../../.storybook/preview';
import { SubmitButton } from './submit-button';

/** A server answer that never arrives, to hold the pending state. */
const waiting = fn(() => new Promise<void>(() => {}));

const meta = preview.meta({
  title: 'Actions/SubmitButton',
  component: SubmitButton,
  args: { children: 'Continuar', loadingLabel: 'Aceitando…' },
  parameters: {
    docs: {
      description: {
        component:
          'Submit button for a form whose `action` runs on the server. It reads the form status, so it shows the paws and refuses a second click until the action and the page it opens are done. `busy` covers a form that posts natively. Other props are those of `Button`.',
      },
    },
  },
  render: (args) => (
    <form action={waiting}>
      <SubmitButton {...args} />
    </form>
  ),
});

export const Idle = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(
      canvas.getByRole('button', { name: 'Continuar' }),
    ).toHaveFocus();
  },
});

/** After a click, while the server answers. */
export const Pending = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Continuar' }));
    const button = await canvas.findByRole('button', { name: 'Aceitando…' });
    await expect(button).toBeDisabled();
    await expect(waiting).toHaveBeenCalledOnce();
  },
});

export const Busy = meta.story({
  args: {
    busy: true,
    variant: 'outline',
    children: 'Entrar com Google',
    loadingLabel: 'Conectando ao Google…',
  },
});
