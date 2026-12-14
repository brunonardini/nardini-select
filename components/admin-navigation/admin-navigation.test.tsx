import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { AdminNavigation } from './admin-navigation';

vi.mock('@/app/fonts', () => ({
  adminActionFont: { variable: 'font-admin-action' },
}));

const media = new EventTarget();
beforeEach(() => vi.stubGlobal('matchMedia', () => media));
afterEach(() => vi.unstubAllGlobals());

it('opens the staff drawer and closes it when the sidebar becomes available', async () => {
  const user = userEvent.setup();
  render(
    <AdminNavigation
      pathname="/admin"
      access="staff"
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Início</h1>
    </AdminNavigation>,
  );
  await user.click(screen.getByRole('button', { name: 'Menu' }));
  const dialog = await screen.findByRole('dialog', { name: 'Menu' });
  expect(within(dialog).getByRole('link', { name: 'Início' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(
    within(dialog).queryByRole('link', { name: 'Usuários' }),
  ).not.toBeInTheDocument();
  act(() => {
    media.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
  });
  expect(dialog).toBeInTheDocument();
  act(() => {
    media.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
  });
  expect(
    screen.queryByRole('dialog', { name: 'Menu' }),
  ).not.toBeInTheDocument();
});

it('closes the drawer when the current page is chosen', async () => {
  const user = userEvent.setup();
  render(
    <AdminNavigation
      pathname="/admin"
      access="staff"
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Início</h1>
    </AdminNavigation>,
  );
  await user.click(screen.getByRole('button', { name: 'Menu' }));
  const dialog = await screen.findByRole('dialog', { name: 'Menu' });
  await user.click(within(dialog).getByRole('link', { name: 'Início' }));
  expect(
    screen.queryByRole('dialog', { name: 'Menu' }),
  ).not.toBeInTheDocument();
});

it('marks Perfil as the current page from the account menu', async () => {
  const user = userEvent.setup();
  render(
    <AdminNavigation
      pathname="/admin/perfil"
      access="staff"
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Perfil</h1>
    </AdminNavigation>,
  );
  await user.click(screen.getByRole('button', { name: /Conta de/ }));
  const account = await screen.findByRole('dialog', { name: 'Ana Martins' });
  expect(
    within(account).getByRole('button', { name: 'Perfil' }),
  ).toHaveAttribute('aria-current', 'page');
});

it('shows the Google photo in the account menu', () => {
  render(
    <AdminNavigation
      pathname="/admin"
      access="administrator"
      name="Ana Martins"
      photoSrc="/admin/api/avatar/user-1"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Início</h1>
    </AdminNavigation>,
  );
  const account = screen.getByRole('button', { name: /Conta de/ });
  expect(within(account).getByRole('presentation')).toHaveAttribute(
    'src',
    expect.stringContaining('/admin/api/avatar/user-1'),
  );
  expect(within(account).queryByText('AM')).not.toBeInTheDocument();
});

it('offers only sign-out while terms are outdated', async () => {
  const user = userEvent.setup();
  render(
    <AdminNavigation
      pathname="/admin/termos/aceitar"
      access="terms"
      name={null}
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Aceite os termos</h1>
    </AdminNavigation>,
  );
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Nardini Select Admin' }),
  ).toHaveAttribute('href', '/admin/termos/aceitar');
  await user.click(screen.getByRole('button', { name: /Conta de/ }));
  const account = await screen.findByRole('dialog', { name: 'Minha conta' });
  expect(within(account).getByRole('button', { name: 'Sair' })).toBeVisible();
  expect(within(account).queryByText('Perfil')).not.toBeInTheDocument();
});

it('shows the catalog group only to people who may open it', async () => {
  const { rerender } = render(
    <AdminNavigation
      pathname="/admin/catalogo/novo"
      access="staff"
      areas={['catalog']}
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Novo produto</h1>
    </AdminNavigation>,
  );
  const nav = screen.getByRole('navigation', { name: 'Administração' });
  expect(within(nav).getByRole('link', { name: 'Produtos' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(within(nav).getByRole('link', { name: 'Categorias' })).toHaveAttribute(
    'href',
    '/admin/catalogo/categorias',
  );
  expect(
    within(nav).queryByRole('link', { name: 'Usuários' }),
  ).not.toBeInTheDocument();
  const group = within(nav).getByRole('button', { name: 'Catálogo' });
  await userEvent.click(group);
  await waitFor(() =>
    expect(within(nav).queryByRole('link', { name: 'Marcas' })).toBeNull(),
  );
  await userEvent.click(group);
  expect(
    await within(nav).findByRole('link', { name: 'Marcas' }),
  ).toBeVisible();
  rerender(
    <AdminNavigation
      pathname="/admin"
      access="staff"
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Início</h1>
    </AdminNavigation>,
  );
  expect(
    screen.queryByRole('link', { name: 'Produtos' }),
  ).not.toBeInTheDocument();
});

it('marks the deepest matching destination and lists flat links when compact', () => {
  render(
    <AdminNavigation
      pathname="/admin/catalogo/marcas"
      access="administrator"
      areas={['catalog', 'inventory', 'purchasing', 'admin']}
      name="Ana Martins"
      collapsed
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Marcas</h1>
    </AdminNavigation>,
  );
  const nav = screen.getByRole('navigation', { name: 'Administração' });
  expect(within(nav).getByRole('link', { name: 'Marcas' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(
    within(nav).getByRole('link', { name: 'Produtos' }),
  ).not.toHaveAttribute('aria-current');
  expect(within(nav).getByRole('link', { name: 'Saldos' })).toBeVisible();
  expect(within(nav).queryByRole('button', { name: 'Catálogo' })).toBeNull();
  expect(within(nav).getByRole('link', { name: 'Auditoria' })).toBeVisible();
});

it('shows the stock group on its own and marks the deepest link', () => {
  render(
    <AdminNavigation
      pathname="/admin/estoque/movimentos"
      access="staff"
      areas={['inventory']}
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Movimentos</h1>
    </AdminNavigation>,
  );
  const nav = screen.getByRole('navigation', { name: 'Administração' });
  expect(within(nav).getByRole('button', { name: 'Estoque' })).toBeVisible();
  expect(within(nav).getByRole('link', { name: 'Movimentos' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(within(nav).getByRole('link', { name: 'Saldos' })).not.toHaveAttribute(
    'aria-current',
  );
  expect(within(nav).queryByRole('link', { name: 'Produtos' })).toBeNull();
});

it('shows purchases and suppliers without the stock links', () => {
  render(
    <AdminNavigation
      pathname="/admin/compras/fornecedores"
      access="staff"
      areas={['purchasing']}
      name="Ana Martins"
      collapsed={false}
      onToggle={vi.fn()}
      signOutAction={vi.fn()}
    >
      <h1>Fornecedores</h1>
    </AdminNavigation>,
  );
  const nav = screen.getByRole('navigation', { name: 'Administração' });
  expect(within(nav).getByRole('button', { name: 'Estoque' })).toBeVisible();
  expect(
    within(nav).getByRole('link', { name: 'Fornecedores' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(
    within(nav).getByRole('link', { name: 'Compras' }),
  ).not.toHaveAttribute('aria-current');
  expect(within(nav).queryByRole('link', { name: 'Saldos' })).toBeNull();
  expect(within(nav).queryByRole('button', { name: 'Catálogo' })).toBeNull();
});
