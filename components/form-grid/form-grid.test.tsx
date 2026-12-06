import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormField, FormGrid, FormSection } from './form-grid';

describe('FormGrid', () => {
  it('titles the section and marks each cell span', () => {
    render(
      <FormSection title="Acesso">
        <FormGrid>
          <FormField span={6}>Papel</FormField>
          <FormField>Nome</FormField>
        </FormGrid>
      </FormSection>,
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Acesso' })).toBe(
      screen.getByText('Acesso'),
    );
    expect(screen.getByText('Papel')).toHaveAttribute('data-span', '6');
    expect(screen.getByText('Nome')).toHaveAttribute('data-span', '12');
  });

  it('shows a description under the title', () => {
    render(
      <FormSection title="Opções" description="O que muda entre as variantes.">
        <FormGrid>
          <FormField>Opção 1</FormField>
        </FormGrid>
      </FormSection>,
    );
    expect(screen.getByText('O que muda entre as variantes.').tagName).toBe(
      'P',
    );
  });
});
