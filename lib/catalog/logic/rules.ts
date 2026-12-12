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

/**
 * The ids in their new order after moving `id` to the zero-based
 * `position`. The position is clamped to the list; an unknown id leaves
 * the order as it was.
 */
export function moveToPosition(
  ids: readonly string[],
  id: string,
  position: number,
): string[] {
  if (!ids.includes(id)) return [...ids];
  const rest = ids.filter((other) => other !== id);
  const target = Math.min(Math.max(Math.trunc(position), 0), rest.length);
  return [...rest.slice(0, target), id, ...rest.slice(target)];
}

/**
 * Moves one category among its siblings and returns the whole list, every
 * other item keeping its place. Items are matched by `parentId`.
 */
export function reorderSiblings<
  T extends { id: string; parentId: string | null },
>(items: readonly T[], id: string, position: number): T[] {
  const moved = items.find((item) => item.id === id);
  if (!moved) return [...items];
  const group = items.filter((item) => item.parentId === moved.parentId);
  const order = moveToPosition(
    group.map((item) => item.id),
    id,
    position,
  ).map((key) => group.find((item) => item.id === key) as T);
  let next = 0;
  return items.map((item) =>
    item.parentId === moved.parentId ? order[next++]! : item,
  );
}

export function productCountText(count: number): string {
  if (count === 0) return 'Nenhum produto';
  return count === 1 ? '1 produto' : `${count} produtos`;
}
