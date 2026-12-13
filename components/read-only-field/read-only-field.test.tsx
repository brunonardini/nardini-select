import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ReadOnlyField } from './read-only-field';

describe('ReadOnlyField', () => {
  it('pairs the label with the value and stays out of the tab order', () => {
    render(<ReadOnlyField label="E-mail">ana@exemplo.com</ReadOnlyField>);
    expect(screen.getByRole('term')).toHaveTextContent('E-mail');
    expect(screen.getByRole('definition')).toHaveTextContent('ana@exemplo.com');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(document.querySelector('[tabindex]')).toBeNull();
  });

  it('describes the value under the same label', () => {
    render(
      <ReadOnlyField label="Tipo" description="O tipo não muda.">
        Alimento
      </ReadOnlyField>,
    );
    expect(screen.getAllByRole('term')).toHaveLength(1);
    expect(
      screen.getAllByRole('definition').map((item) => item.textContent),
    ).toEqual(['Alimento', 'O tipo não muda.']);
  });

  it.each([undefined, null, '', false])('shows a dash for %s', (value) => {
    render(<ReadOnlyField label="Último acesso">{value}</ReadOnlyField>);
    expect(screen.getByRole('definition')).toHaveTextContent('—');
  });
});
