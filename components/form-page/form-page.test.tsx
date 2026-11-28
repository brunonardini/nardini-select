import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormPage } from './form-page';

describe('FormPage', () => {
  it('links back to the listing above the heading and lede', () => {
    render(
      <FormPage
        backHref="/admin/papeis"
        backLabel="Papéis"
        title="Estoque"
        lede="Edite os dados do papel."
      >
        <form aria-label="Papel" />
      </FormPage>,
    );
    expect(
      screen.getByRole('link', { name: 'Voltar para Papéis' }),
    ).toHaveAttribute('href', '/admin/papeis');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Estoque',
    );
    expect(screen.getByText('Edite os dados do papel.')).toBeVisible();
    expect(screen.getByRole('form', { name: 'Papel' })).toBeInTheDocument();
  });
});
