import { describe, expect, it } from 'vitest';

import { guardedRoutes, publicAdminFiles } from './routes';

describe('route table', () => {
  it('keeps the later admin pages admin-only and the home open to pending users', () => {
    const home = guardedRoutes.find(
      (route) => route.file === 'app/admin/page.tsx',
    );
    expect(home).toMatchObject({
      allow: ['pending', 'active'],
      adminOnly: false,
    });
    expect(
      guardedRoutes.find(
        (route) => route.file === 'app/admin/usuarios/page.tsx',
      ),
    ).toMatchObject({ allow: ['active'], adminOnly: true });
    expect(
      guardedRoutes.find(
        (route) => route.file === 'app/admin/termos/aceitar/page.tsx',
      )?.allow,
    ).toEqual(['terms_outdated']);
  });

  it('lists each file once and never sets both adminOnly and a permission', () => {
    const files = guardedRoutes.map((route) => route.file);
    expect(new Set(files).size).toBe(files.length);
    for (const route of guardedRoutes) {
      expect(route.adminOnly && Boolean(route.permission), route.file).toBe(
        false,
      );
    }
  });

  it('opens the catalog by permission', () => {
    const find = (file: string) =>
      guardedRoutes.find((route) => route.file === file);
    expect(find('app/admin/catalogo/page.tsx')).toMatchObject({
      allow: ['active'],
      adminOnly: false,
      permission: 'catalog.view',
    });
    expect(find('app/admin/catalogo/novo/page.tsx')?.permission).toBe(
      'catalog.edit',
    );
    expect(find('app/admin/catalogo/actions.ts')?.permission).toBe(
      'catalog.edit',
    );
    expect(find('app/admin/catalogo/status-actions.ts')?.permission).toBe(
      'catalog.publish',
    );
  });

  it('opens the stock pages with the view key and its actions with the edit key', () => {
    const permissions = Object.fromEntries(
      guardedRoutes
        .filter((route) => route.file.startsWith('app/admin/estoque/'))
        .map((route) => [route.file, route.permission]),
    );
    expect(permissions).toEqual({
      'app/admin/estoque/page.tsx': 'inventory.view',
      'app/admin/estoque/[variantId]/page.tsx': 'inventory.view',
      'app/admin/estoque/movimentos/page.tsx': 'inventory.view',
      'app/admin/estoque/actions.ts': 'inventory.edit',
    });
  });

  it('opens purchases and suppliers with the purchasing keys only', () => {
    const permissions = Object.fromEntries(
      guardedRoutes
        .filter((route) => route.file.startsWith('app/admin/compras/'))
        .map((route) => [route.file, route.permission]),
    );
    expect(permissions).toEqual({
      'app/admin/compras/page.tsx': 'purchasing.view',
      'app/admin/compras/[id]/page.tsx': 'purchasing.view',
      'app/admin/compras/nova/page.tsx': 'purchasing.edit',
      'app/admin/compras/[id]/receber/page.tsx': 'purchasing.edit',
      'app/admin/compras/actions.ts': 'purchasing.edit',
      'app/admin/compras/fornecedores/page.tsx': 'purchasing.view',
      'app/admin/compras/fornecedores/actions.ts': 'purchasing.edit',
    });
  });

  it('does not list the acceptance page as public', () => {
    expect(publicAdminFiles).not.toContain('app/admin/termos/aceitar/page.tsx');
    expect(publicAdminFiles).toContain('app/admin/entrar/page.tsx');
  });
});
