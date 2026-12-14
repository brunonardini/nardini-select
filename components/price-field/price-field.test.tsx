import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PriceField } from './price-field';

function submitted(form: HTMLFormElement): FormDataEntryValue | null {
  return new FormData(form).get('price_cents');
}

describe('PriceField', () => {
  it('shows a stored price in reais and submits centavos', () => {
    render(
      <form data-testid="form">
        <PriceField label="Preço" name="price_cents" defaultValue={12990} />
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Preço' });
    expect((input as HTMLInputElement).value).toMatch(/R\$\s129,90/);
    expect(submitted(screen.getByTestId('form'))).toBe('12990');
  });

  it('turns a typed price into whole centavos', async () => {
    const onValueChange = vi.fn();
    render(
      <form data-testid="form">
        <PriceField
          label="Preço"
          name="price_cents"
          onValueChange={onValueChange}
        />
      </form>,
    );
    const input = screen.getByRole('textbox', { name: 'Preço' });
    await userEvent.type(input, '1.234,56');
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(123456);
    expect(submitted(screen.getByTestId('form'))).toBe('123456');

    await userEvent.clear(input);
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(submitted(screen.getByTestId('form'))).toBe('');
  });

  it('raises a typed zero to one centavo unless zero is allowed', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <PriceField label="Custo" name="cost" onValueChange={onValueChange} />,
    );
    const input = screen.getByRole('textbox', { name: 'Custo' });
    await userEvent.type(input, '0');
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    rerender(
      <PriceField
        label="Custo"
        name="cost"
        onValueChange={onValueChange}
        minCents={0}
        maxCents={20_000_000}
      />,
    );
    await userEvent.clear(input);
    await userEvent.type(input, '0');
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(0);
    await userEvent.clear(input);
    await userEvent.type(input, '150000');
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(15_000_000);
  });

  it('follows a controlled value', () => {
    const { rerender } = render(
      <PriceField label="Preço" name="price_cents" value={500} />,
    );
    const input = screen.getByRole('textbox', { name: 'Preço' });
    expect((input as HTMLInputElement).value).toMatch(/5,00/);
    rerender(<PriceField label="Preço" name="price_cents" value={null} />);
    expect((input as HTMLInputElement).value).toBe('');
  });

  it('shows the error and the disabled reason', () => {
    const { rerender } = render(
      <PriceField
        label="Preço"
        name="price_cents"
        error="Informe um preço maior que zero."
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Preço' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByText('Informe um preço maior que zero.')).toBeVisible();
    rerender(
      <PriceField
        label="Preço"
        name="price_cents"
        disabled
        disabledReason="Sem permissão para editar."
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Preço' })).toBeDisabled();
    expect(screen.getByText('Sem permissão para editar.')).toBeVisible();
  });
});
