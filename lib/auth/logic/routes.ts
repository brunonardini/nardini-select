import type { PermissionKey } from '@/lib/permissions/catalog';

import type { AccessOptions } from './access';

/** An entry is admin-only or needs a permission, never both. */
export type GuardedRoute = {
  file: string;
  allow: AccessOptions['allow'];
} & (
  | { adminOnly: boolean; permission?: undefined }
  | { adminOnly: false; permission: PermissionKey }
);

const pendingOrActive = ['pending', 'active'] as const;
const active = ['active'] as const;
const terms = ['terms_outdated'] as const;
const allStates = ['terms_outdated', 'pending', 'active'] as const;

function permissionRoute(
  file: string,
  permission: PermissionKey,
): GuardedRoute[] {
  return [{ file, allow: active, adminOnly: false, permission }];
}

/**
 * B2 route table. Every admin page, action, and route is listed here
 * or in `publicAdminFiles`.
 */
export const guardedRoutes: readonly GuardedRoute[] = [
  { file: 'app/admin/page.tsx', allow: pendingOrActive, adminOnly: false },
  { file: 'app/admin/actions.ts', allow: allStates, adminOnly: false },
  {
    file: 'app/admin/perfil/page.tsx',
    allow: pendingOrActive,
    adminOnly: false,
  },
  {
    file: 'app/admin/perfil/actions.ts',
    allow: pendingOrActive,
    adminOnly: false,
  },
  {
    file: 'app/admin/termos/aceitar/page.tsx',
    allow: terms,
    adminOnly: false,
  },
  {
    file: 'app/admin/termos/aceitar/actions.ts',
    allow: terms,
    adminOnly: false,
  },
  { file: 'app/admin/usuarios/page.tsx', allow: active, adminOnly: true },
  {
    file: 'app/admin/usuarios/[id]/page.tsx',
    allow: active,
    adminOnly: true,
  },
  { file: 'app/admin/usuarios/actions.ts', allow: active, adminOnly: true },
  {
    file: 'app/admin/usuarios/invitation-actions.ts',
    allow: active,
    adminOnly: true,
  },
  { file: 'app/admin/papeis/page.tsx', allow: active, adminOnly: true },
  { file: 'app/admin/papeis/[id]/page.tsx', allow: active, adminOnly: true },
  { file: 'app/admin/papeis/novo/page.tsx', allow: active, adminOnly: true },
  { file: 'app/admin/papeis/actions.ts', allow: active, adminOnly: true },
  { file: 'app/admin/auditoria/page.tsx', allow: active, adminOnly: true },
  { file: 'app/admin/api/usuarios/route.ts', allow: active, adminOnly: true },
  ...permissionRoute('app/admin/catalogo/page.tsx', 'catalog.view'),
  ...permissionRoute('app/admin/catalogo/novo/page.tsx', 'catalog.edit'),
  ...permissionRoute('app/admin/catalogo/[id]/page.tsx', 'catalog.view'),
  ...permissionRoute('app/admin/catalogo/actions.ts', 'catalog.edit'),
  ...permissionRoute('app/admin/catalogo/status-actions.ts', 'catalog.publish'),
  ...permissionRoute('app/admin/catalogo/categorias/page.tsx', 'catalog.view'),
  ...permissionRoute(
    'app/admin/catalogo/categorias/actions.ts',
    'catalog.edit',
  ),
  ...permissionRoute('app/admin/catalogo/marcas/page.tsx', 'catalog.view'),
  ...permissionRoute('app/admin/catalogo/marcas/actions.ts', 'catalog.edit'),
  ...permissionRoute(
    'app/admin/api/catalogo/[id]/imagens/route.ts',
    'catalog.edit',
  ),
  ...permissionRoute(
    'app/admin/api/catalogo/imagens/[key]/[width]/route.ts',
    'catalog.view',
  ),
  ...permissionRoute('app/admin/estoque/page.tsx', 'inventory.view'),
  ...permissionRoute(
    'app/admin/estoque/[variantId]/page.tsx',
    'inventory.view',
  ),
  ...permissionRoute('app/admin/estoque/movimentos/page.tsx', 'inventory.view'),
  ...permissionRoute('app/admin/estoque/actions.ts', 'inventory.edit'),
  ...permissionRoute('app/admin/compras/page.tsx', 'purchasing.view'),
  ...permissionRoute('app/admin/compras/[id]/page.tsx', 'purchasing.view'),
  ...permissionRoute('app/admin/compras/nova/page.tsx', 'purchasing.edit'),
  ...permissionRoute(
    'app/admin/compras/[id]/receber/page.tsx',
    'purchasing.edit',
  ),
  ...permissionRoute('app/admin/compras/actions.ts', 'purchasing.edit'),
  ...permissionRoute(
    'app/admin/compras/fornecedores/page.tsx',
    'purchasing.view',
  ),
  ...permissionRoute(
    'app/admin/compras/fornecedores/actions.ts',
    'purchasing.edit',
  ),
  {
    file: 'app/admin/api/avatar/[userId]/route.ts',
    allow: pendingOrActive,
    adminOnly: false,
  },
];

export const publicAdminFiles = [
  'app/admin/entrar/page.tsx',
  'app/admin/convite/[token]/page.tsx',
  'app/admin/convite/[token]/iniciar/route.ts',
  'app/admin/termos/page.tsx',
  'app/admin/privacidade/page.tsx',
] as const;
