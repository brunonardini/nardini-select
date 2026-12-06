import { tidy } from './text';

export const CATEGORY_NAME_MAX = 60;
export const BRAND_NAME_MAX = 60;

export function entityName(value: string, max: number): string | null {
  const name = tidy(value);
  return name && name.length <= max ? name : null;
}

/**
 * A category may sit under a top-level category only: one level deep.
 * Returns the error, or null when the parent is fine.
 */
export function parentError(input: {
  id: string | null;
  parentId: string | null;
  parentOfParent: string | null | undefined;
  hasChildren: boolean;
}): string | null {
  if (!input.parentId) return null;
  if (input.parentOfParent === undefined)
    return 'Escolha uma categoria da lista.';
  if (input.parentId === input.id)
    return 'Uma categoria não fica dentro dela mesma.';
  if (input.parentOfParent !== null) {
    return 'Escolha uma categoria principal: as categorias têm um nível só.';
  }
  if (input.hasChildren) {
    return 'Esta categoria tem subcategorias, então fica no nível principal.';
  }
  return null;
}

/** The sibling to swap with, or null at either end. */
export function neighbor<T extends { id: string }>(
  siblings: readonly T[],
  id: string,
  direction: 'up' | 'down',
): T | null {
  const index = siblings.findIndex((item) => item.id === id);
  if (index < 0) return null;
  return siblings[direction === 'up' ? index - 1 : index + 1] ?? null;
}

export function productCountText(count: number): string {
  if (count === 0) return 'Nenhum produto';
  return count === 1 ? '1 produto' : `${count} produtos`;
}
