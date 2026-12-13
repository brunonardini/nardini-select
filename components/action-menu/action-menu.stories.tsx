import preview from '../../.storybook/preview';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { ActionMenu, type ActionMenuItem } from './action-menu';

const moveUp = fn();
const remove = fn();

const actions: ActionMenuItem[] = [
  { key: 'edit', label: 'Editar', icon: 'edit', href: '/admin/catalogo' },
  { key: 'up', label: 'Mover para cima', icon: 'up', onClick: moveUp },
  {
    key: 'delete',
    label: 'Excluir',
    icon: 'trash',
    disabled: true,
    onClick: remove,
  },
];

const meta = preview.meta({
  title: 'Actions/ActionMenu',
  component: ActionMenu,
  args: { title: 'Passeio', actions },
});

/** The ⋮ trigger alone. No menu is rendered until it opens. */
export const Closed = meta.story({
  play: async ({ canvas, canvasElement }) => {
    await expect(
      canvas.getByRole('button', { name: 'Ações de Passeio' }),
    ).toBeVisible();
    await expect(
      within(canvasElement.ownerDocument.body).queryByRole('menu'),
    ).not.toBeInTheDocument();
  },
});

/** A link, a callback and a disabled entry, named after the record. */
export const Open = meta.story({
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Ações de Passeio' }),
    );
    const page = within(canvasElement.ownerDocument.body);
    const menu = await page.findByRole('menu', { name: 'Ações de Passeio' });
    await expect(
      within(menu).getByRole('menuitem', { name: 'Editar' }),
    ).toHaveAttribute('href', '/admin/catalogo');
    await expect(
      within(menu).getByRole('menuitem', { name: 'Excluir' }),
    ).toHaveAttribute('aria-disabled', 'true');
  },
});

function CallbackExample() {
  const [moves, setMoves] = useState(0);
  return (
    <div>
      <ActionMenu
        title="Passeio"
        actions={[
          {
            key: 'up',
            label: 'Mover para cima',
            icon: 'up',
            onClick: () => setMoves((count) => count + 1),
          },
        ]}
      />
      <p>Movimentos: {moves}</p>
    </div>
  );
}

/** A callback runs once, closes the menu and returns focus to the trigger. */
export const Callback = meta.story({
  render: () => <CallbackExample />,
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: 'Ações de Passeio' });
    await userEvent.click(trigger);
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      await page.findByRole('menuitem', { name: 'Mover para cima' }),
    );
    await expect(canvas.getByText('Movimentos: 1')).toBeVisible();
    // The menu leaves the page only after its closing transition.
    await waitFor(() =>
      expect(page.queryByRole('menu')).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  },
});
