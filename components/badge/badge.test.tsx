import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Badge } from './badge';

describe('Badge', () => {
  it('renders a neutral label by default', () => {
    render(<Badge>Inativa</Badge>);
    expect(screen.getByText('Inativa')).toHaveAttribute('data-tone', 'neutral');
  });

  it('renders the strong tone and keeps the caller class', () => {
    render(
      <Badge tone="strong" className="extra">
        Principal
      </Badge>,
    );
    const badge = screen.getByText('Principal');
    expect(badge).toHaveAttribute('data-tone', 'strong');
    expect(badge).toHaveClass('extra');
  });
});
