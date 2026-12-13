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
  {
    key: 'inventory.view',
    group: 'Estoque',
    label: 'Ver o estoque',
    description: 'Abre os saldos e os movimentos, sem alterar nada.',
    requires: [],
  },
  {
    key: 'inventory.edit',
    group: 'Estoque',
    label: 'Movimentar o estoque',
    description: 'Registra entradas e saídas avulsas e estorna movimentos.',
    requires: ['inventory.view'],
  },
  {
    key: 'purchasing.view',
    group: 'Compras',
    label: 'Ver as compras',
    description:
      'Abre as compras e os fornecedores, com os custos, sem alterar nada.',
    requires: [],
  },
  {
    key: 'purchasing.edit',
    group: 'Compras',
    label: 'Editar as compras',
    description:
      'Cadastra fornecedores, registra compras e as recebe ou cancela, o que muda o estoque.',
    requires: ['purchasing.view'],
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
