import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ActionMenu } from './action-menu';

describe('ActionMenu', () => {
  it('names the trigger and menu after the record', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <ActionMenu
        title="Passeio"
        actions={[
          { key: 'edit', label: 'Editar', icon: 'edit', href: '/editar' },
          { key: 'up', label: 'Mover para cima', icon: 'up', onClick },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Ações de Passeio' }));
    expect(
      await screen.findByRole('menu', { name: 'Ações de Passeio' }),
    ).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/editar',
    );
    await user.click(screen.getByRole('menuitem', { name: 'Mover para cima' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
