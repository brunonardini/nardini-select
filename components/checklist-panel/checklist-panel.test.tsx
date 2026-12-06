import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ChecklistPanel } from './checklist-panel';

describe('ChecklistPanel', () => {
  it('lists each pending item as a link to its field', () => {
    render(
      <ChecklistPanel
        title="Pendências para publicar"
        doneText="Nada pendente."
        description="Resolva os itens abaixo para ativar o produto."
        items={[
          { key: 'note', label: 'Por que escolhemos', href: '#curator-note' },
          {
            key: 'image',
            label: 'Uma imagem com texto alternativo',
            href: '#images',
          },
        ]}
      />,
    );
    const panel = screen.getByRole('region', {
      name: 'Pendências para publicar',
    });
    const links = within(panel).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '#curator-note',
      '#images',
    ]);
    expect(
      within(panel).getByText('Resolva os itens abaixo para ativar o produto.'),
    ).toBeVisible();
    expect(within(panel).queryByText('Nada pendente.')).toBeNull();
  });

  it('says when nothing is pending', () => {
    render(
      <ChecklistPanel
        title="Pendências para publicar"
        doneText="Nada pendente. O produto pode ser ativado."
        items={[]}
      />,
    );
    expect(
      screen.getByText('Nada pendente. O produto pode ser ativado.'),
    ).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
