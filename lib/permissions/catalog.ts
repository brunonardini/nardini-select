/**
 * Valid permission keys, in display order, with their pt-BR labels. The
 * role form saves only these keys. `requires` lists the keys a grant
 * depends on: granting a key adds them, and removing one of them removes
 * the key (`normalizeGrants`).
 */
export const permissionCatalog = [
  {
    key: 'catalog.view',
    group: 'Catálogo',
    label: 'Ver o catálogo',
    description: 'Abre a listagem e os produtos, sem alterar nada.',
    requires: [],
  },
  {
    key: 'catalog.edit',
    group: 'Catálogo',
    label: 'Editar o catálogo',
    description:
      'Cria e altera produtos, variantes, imagens, kits, categorias e marcas.',
    requires: ['catalog.view'],
  },
  {
    key: 'catalog.publish',
    group: 'Catálogo',
    label: 'Publicar produtos',
    description: 'Ativa, arquiva e restaura produtos e exclui rascunhos.',
    requires: ['catalog.view'],
  },
] as const satisfies readonly PermissionDefinition[];

export type PermissionDefinition = {
  key: string;
  group: string;
  label: string;
  description: string;
  requires: readonly string[];
};

export type PermissionKey = (typeof permissionCatalog)[number]['key'];

export const permissionKeys: readonly PermissionKey[] = permissionCatalog.map(
  (permission) => permission.key,
);
