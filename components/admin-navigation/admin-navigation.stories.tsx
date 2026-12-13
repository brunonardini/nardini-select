import preview from '../../.storybook/preview';
import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { AdminNavigation } from './admin-navigation';

const meta = preview.meta({
  title: 'Backoffice/AdminNavigation',
  component: AdminNavigation,
  args: {
    pathname: '/admin/usuarios/124',
    access: 'administrator',
    areas: ['catalog', 'inventory', 'purchasing', 'admin'],
    name: 'Ana Martins',
    collapsed: false,
    onToggle: () => {},
    signOutAction: fn(),
    children: <h1>Usuários</h1>,
  },
  parameters: {
    viewport: {
      options: {
        adminTablet: {
          name: 'Tablet (834×1194)',
          styles: { width: '834px', height: '1194px' },
          type: 'tablet',
        },
      },
    },
  },
});

export const Desktop = meta.story({
  globals: { viewport: { value: 'desktop' } },
  render: function AdjustableSidebar(args) {
    const [collapsed, setCollapsed] = useState(false);
    return (
      <AdminNavigation
        {...args}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />
    );
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('link', { name: 'Usuários' }),
    ).toHaveAttribute('aria-current', 'page');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Recolher menu lateral' }),
    );
    const expand = canvas.getByRole('button', {
      name: 'Expandir menu lateral',
    });
    await expect(expand).toHaveFocus();
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(expand);
    await expect(
      canvas.getByRole('button', { name: 'Recolher menu lateral' }),
    ).toHaveAttribute('aria-expanded', 'true');
  },
});

export const StockOnly = meta.story({
  args: {
    pathname: '/admin/estoque',
    access: 'staff',
    areas: ['inventory'],
    children: <h1>Saldos</h1>,
  },
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Saldos' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      canvas.getByRole('link', { name: 'Movimentos' }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('link', { name: 'Produtos' }),
    ).not.toBeInTheDocument();
  },
});

/** Purchases have their own key, so they can show without the balances. */
export const PurchasingOnly = meta.story({
  args: {
    pathname: '/admin/compras',
    access: 'staff',
    areas: ['purchasing'],
    children: <h1>Compras</h1>,
  },
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Compras' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(
      canvas.getByRole('link', { name: 'Fornecedores' }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole('link', { name: 'Saldos' }),
    ).not.toBeInTheDocument();
  },
});

export const TabletCollapsed = meta.story({
  args: { collapsed: true },
  globals: { viewport: { value: 'adminTablet' } },
});

export const MobileDrawer = meta.story({
  globals: { viewport: { value: 'mobile' } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole('button', { name: 'Menu' });
    const account = canvas.getByRole('button', { name: /Conta de/ });
    const icon = trigger.querySelector('svg');
    await expect(trigger).toHaveStyle({
      width: '36px',
      height: '36px',
      borderRadius: '8px',
    });
    await expect(icon).toHaveStyle({ width: '18px', height: '18px' });
    await expect(account.querySelector('.avatar')).toHaveStyle({
      width: '36px',
      height: '36px',
      borderRadius: '50%',
    });

    await userEvent.click(trigger);
    const drawer = body.getByRole('dialog', { name: 'Menu' });
    const close = within(drawer).getByRole('button', { name: 'Fechar menu' });
    await expect(close).toBeVisible();
    await expect(close).toHaveStyle({ width: '36px', height: '36px' });
    await userEvent.click(close);
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.click(trigger);
    close.focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.click(trigger);
  },
});

export const Account = meta.story({
  globals: { viewport: { value: 'desktop' } },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Conta de/ }));
    const popup = within(canvasElement.ownerDocument.body).getByRole('dialog', {
      name: 'Ana Martins',
    });
    const profile = within(popup).getByText('Perfil');
    const signOut = within(popup).getByRole('button', { name: 'Sair' });
    await expect(profile).toHaveAttribute('href', '/admin/perfil');
    for (const action of [profile, signOut]) {
      await expect(action).toHaveStyle({
        fontSize: '14px',
        fontWeight: '650',
        textDecorationLine: 'none',
      });
      await expect(action.querySelector('svg')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    }
    await userEvent.click(signOut);
    await waitFor(() => expect(args.signOutAction).toHaveBeenCalled());
  },
});

export const AccountWithOutdatedTerms = meta.story({
  args: {
    access: 'terms',
    name: 'Ana Carolina Martins de Albuquerque e Silva',
  },
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Conta de/ }));
    const popup = within(canvasElement.ownerDocument.body).getByRole('dialog', {
      name: /Ana Carolina/,
    });
    await expect(
      within(popup).getByRole('button', { name: 'Sair' }),
    ).toBeVisible();
    await expect(within(popup).queryByText('Perfil')).not.toBeInTheDocument();
  },
});
