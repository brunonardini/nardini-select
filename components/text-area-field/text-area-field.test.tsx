import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { TextAreaField } from './text-area-field';

describe('TextAreaField', () => {
  it('names the field and submits the typed text', async () => {
    render(
      <form data-testid="form">
        <TextAreaField
          label="Por que escolhemos"
          name="curatorNote"
          description="Escreva sem promessas de saúde."
        />
      </form>,
    );
    const field = screen.getByRole('textbox', { name: 'Por que escolhemos' });
    expect(field.tagName).toBe('TEXTAREA');
    expect(field).toHaveAccessibleDescription(
      'Escreva sem promessas de saúde.',
    );
    await userEvent.type(field, 'Um ingrediente só.');
    expect(
      new FormData(screen.getByTestId<HTMLFormElement>('form')).get(
        'curatorNote',
      ),
    ).toBe('Um ingrediente só.');
  });

  it('shows the error and the disabled reason', () => {
    const { rerender } = render(
      <TextAreaField label="Composição" error="Use até 3.000 caracteres." />,
    );
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Use até 3.000 caracteres.')).toBeVisible();
    rerender(
      <TextAreaField
        label="Composição"
        disabled
        disabledReason="Seu papel só pode ver o catálogo."
      />,
    );
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByText('Seu papel só pode ver o catálogo.')).toBeVisible();
  });
});
