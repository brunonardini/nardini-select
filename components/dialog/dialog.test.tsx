import { render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Dialog } from './dialog';

function ControlledDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir de fora
      </button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        label="Abrir"
        title="Aviso"
        description="Leia antes de continuar."
      >
        <p>Conteúdo do aviso.</p>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('opens and closes', async () => {
    render(
      <Dialog
        label="Abrir"
        title="Aviso"
        description="Leia antes de continuar."
      >
        <p>Conteúdo do aviso.</p>
      </Dialog>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Abrir' });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Aviso' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('opens from outside without its own trigger', async () => {
    render(<ControlledDialog />);
    expect(
      screen.queryByRole('button', { name: 'Abrir' }),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir de fora' }),
    );
    expect(screen.getByRole('dialog', { name: 'Aviso' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });
});
