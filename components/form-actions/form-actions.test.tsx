import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormActions } from './form-actions';

describe('FormActions', () => {
  it('keeps the actions in the given order', () => {
    render(
      <FormActions>
        <a href="#lista">Cancelar</a>
        <button type="submit">Salvar alterações</button>
      </FormActions>,
    );
    const [cancel, save] = [
      screen.getByRole('link', { name: 'Cancelar' }),
      screen.getByRole('button', { name: 'Salvar alterações' }),
    ];
    expect(
      cancel.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
