import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { MeasureField } from './measure-field';

function Field({
  decimals,
  start = '',
}: {
  decimals?: number;
  start?: string;
}) {
  const [value, setValue] = useState(start);
  return (
    <MeasureField
      label="Largura"
      unit="cm"
      decimals={decimals}
      value={value}
      onValueChange={setValue}
    />
  );
}

const input = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Largura (cm)' });

describe('MeasureField', () => {
  it('shows the unit and reads it in the name', () => {
    render(<Field />);
    expect(screen.getByText('cm')).toHaveAttribute('aria-hidden', 'true');
    expect(input()).toHaveAttribute('inputmode', 'numeric');
  });

  it('accepts only digits without decimals', async () => {
    render(<Field />);
    await userEvent.type(input(), '1a2-');
    expect(input()).toHaveValue('12');
  });

  it('accepts one comma and stops at the last decimal place', async () => {
    render(<Field decimals={1} />);
    expect(input()).toHaveAttribute('inputmode', 'decimal');
    await userEvent.type(input(), '12.57');
    expect(input()).toHaveValue('12,5');
  });

  it('drops a comma left at the end', async () => {
    render(<Field decimals={1} />);
    await userEvent.type(input(), '12,');
    await userEvent.tab();
    expect(input()).toHaveValue('12');
  });

  it('keeps the caret in place when it refuses a character', async () => {
    render(<Field start="1234" />);
    await userEvent.type(input(), 'x9', {
      initialSelectionStart: 1,
      initialSelectionEnd: 1,
    });
    expect(input()).toHaveValue('19234');
  });
});
