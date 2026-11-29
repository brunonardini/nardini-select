import { render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Card, CardPlaceholder } from './card';

function renderCard(ui: ReactNode) {
  return render(<ul>{ui}</ul>);
}

describe('Card', () => {
  it.each([undefined, []])(
    'hides the action trigger with actions %j',
    (actions) => {
      renderCard(<Card title="Ana Souza" actions={actions} />);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    },
  );

  it('runs a menu callback once and preserves selection', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onSelectedChange = vi.fn();
    renderCard(
      <Card
        title="Ana Souza"
        selected
        onSelectedChange={onSelectedChange}
        actions={[
          { key: 'history', label: 'Ver histórico', icon: 'history', onClick },
        ]}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Ações de Ana Souza' });
    await user.click(trigger);
    await user.click(
      await screen.findByRole('menuitem', { name: 'Ver histórico' }),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('renders navigation as an anchor and supports actions without selection', async () => {
    const user = userEvent.setup();
    renderCard(
      <Card
        title="Ana Souza"
        actions={[
          {
            key: 'profile',
            label: 'Ver perfil',
            icon: 'profile',
            href: '/admin/usuarios/ana',
          },
        ]}
      />,
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    const item = await screen.findByRole('menuitem', { name: 'Ver perfil' });
    expect(item.tagName).toBe('A');
    expect(item).toHaveAttribute('href', '/admin/usuarios/ana');
  });

  it('prevents disabled actions and links from activating', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderCard(
      <Card
        title="Ana Souza"
        actions={[
          {
            key: 'history',
            label: 'Ver histórico',
            icon: 'history',
            disabled: true,
            onClick,
          },
          {
            key: 'profile',
            label: 'Ver perfil',
            icon: 'profile',
            disabled: true,
            href: '/admin/usuarios/ana',
          },
        ]}
      />,
    );
    await user.click(
      screen.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    const callback = await screen.findByRole('menuitem', {
      name: 'Ver histórico',
    });
    const link = screen.getByRole('menuitem', { name: 'Ver perfil' });
    expect(callback).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).not.toHaveAttribute('href');
    await user.click(callback);
    await user.click(link);
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeVisible();
  });

  it('supports keyboard navigation and restores focus after Escape', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderCard(
      <Card
        title="Ana Souza"
        actions={[
          {
            key: 'profile',
            label: 'Ver perfil',
            icon: 'profile',
            href: '/admin/usuarios/ana',
          },
          { key: 'history', label: 'Ver histórico', icon: 'history', onClick },
        ]}
      />,
    );
    const trigger = screen.getByRole('button', { name: 'Ações de Ana Souza' });
    trigger.focus();
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(
        screen.getByRole('menuitem', { name: 'Ver perfil' }),
      ).toHaveFocus(),
    );
    await user.keyboard('{ArrowDown}');
    expect(
      screen.getByRole('menuitem', { name: 'Ver histórico' }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('dismisses when clicking outside the menu', async () => {
    const user = userEvent.setup();
    renderCard(
      <Card
        title="Ana Souza"
        description="Registro selecionado"
        actions={[
          {
            key: 'profile',
            label: 'Ver perfil',
            icon: 'profile',
            href: '/admin/usuarios/ana',
          },
        ]}
      />,
    );
    await user.click(
      screen.getByRole('button', { name: 'Ações de Ana Souza' }),
    );
    await screen.findByRole('menu');
    await user.click(screen.getByText('Registro selecionado'));
    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
  });

  it('links the title and shows the description and facts', () => {
    renderCard(
      <Card
        title="Ana Souza"
        href="/admin/usuarios/ana"
        description="ana@exemplo.com"
        facts={[
          { key: 'role', label: 'Estoque', value: 'Ativo' },
          { key: 'access', label: 'Último acesso', value: 'Sem registro' },
        ]}
      />,
    );
    expect(screen.getByRole('link', { name: 'Ana Souza' })).toHaveAttribute(
      'href',
      '/admin/usuarios/ana',
    );
    const card = screen.getByRole('listitem');
    expect(within(card).getByText('ana@exemplo.com')).toBeVisible();
    expect(within(card).getByText('Estoque')).toBeVisible();
    expect(within(card).getByText('Sem registro')).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('renders extra content inside the card', () => {
    renderCard(
      <Card title="Ana Silva">
        <button type="button">Gerar novo link</button>
      </Card>,
    );
    expect(
      within(screen.getByRole('listitem')).getByRole('button', {
        name: 'Gerar novo link',
      }),
    ).toBeVisible();
  });

  it('renders a plain title when there is no link or description', () => {
    renderCard(<Card title="Usuário removido" />);
    expect(screen.getByText('Usuário removido').tagName).toBe('SPAN');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('toggles selection from its checkbox', async () => {
    const onSelectedChange = vi.fn();
    const { rerender } = renderCard(
      <Card
        title="Ana Souza"
        selected={false}
        onSelectedChange={onSelectedChange}
      />,
    );
    const checkbox = screen.getByRole('checkbox', {
      name: 'Selecionar Ana Souza',
    });
    expect(checkbox).not.toBeChecked();
    expect(screen.getByRole('listitem')).not.toHaveAttribute('data-selected');
    await userEvent.click(checkbox);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
    rerender(
      <ul>
        <Card title="Ana Souza" selected onSelectedChange={onSelectedChange} />
      </ul>,
    );
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('listitem')).toHaveAttribute('data-selected');
  });
});

describe('CardPlaceholder', () => {
  it('is hidden from assistive technology', () => {
    renderCard(<CardPlaceholder />);
    expect(screen.getByRole('listitem', { hidden: true })).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });
});
