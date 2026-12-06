import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { enterToNextField } from './enter-to-next';

function Form({ onSubmit }: { onSubmit: () => void }) {
  return (
    <form
      onKeyDown={enterToNextField}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input aria-label="Nome" />
      <input type="hidden" name="id" value="1" />
      <input aria-label="Desligado" disabled />
      <input aria-label="Fora da ordem" tabIndex={-1} />
      <textarea aria-label="Descrição" />
      <input type="checkbox" aria-label="Ativo" />
      <input aria-label="Último" />
      <button type="submit">Salvar</button>
    </form>
  );
}

describe('enterToNextField', () => {
  it('moves from a text input to the next field instead of saving', async () => {
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('textbox', { name: 'Nome' }));
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: 'Descrição' })).toHaveFocus();
    await userEvent.keyboard('linha{Enter}outra');
    expect(screen.getByRole('textbox', { name: 'Descrição' })).toHaveValue(
      'linha\noutra',
    );
    await userEvent.click(screen.getByRole('textbox', { name: 'Último' }));
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Salvar' })).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('leaves modified Enter, checkboxes and other keys alone', async () => {
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    const name = screen.getByRole('textbox', { name: 'Nome' });
    await userEvent.click(name);
    await userEvent.keyboard('a{Shift>}{Enter}{/Shift}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(name).toHaveFocus();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ativo' }));
    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('stays put on the last field', async () => {
    render(
      <form onKeyDown={enterToNextField}>
        <input aria-label="Único" />
      </form>,
    );
    const only = screen.getByRole('textbox', { name: 'Único' });
    await userEvent.click(only);
    await userEvent.keyboard('{Enter}');
    expect(only).toHaveFocus();
  });

  it('lets Enter confirm an input method composition', () => {
    render(
      <form onKeyDown={enterToNextField}>
        <input aria-label="Nome" />
        <input aria-label="Sobrenome" />
      </form>,
    );
    const name = screen.getByRole('textbox', { name: 'Nome' });
    name.focus();
    fireEvent.keyDown(name, { key: 'Enter', isComposing: true });
    expect(name).toHaveFocus();
  });
});
