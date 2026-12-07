import { describe, expect, it } from 'vitest';

import {
  entityName,
  moveToPosition,
  parentError,
  productCountText,
  reorderSiblings,
} from './rules';

describe('category and brand rules', () => {
  it('tidies names within the limit', () => {
    expect(entityName('  Camas  e  almofadas ', 60)).toBe('Camas e almofadas');
    expect(entityName('   ', 60)).toBeNull();
    expect(entityName('a'.repeat(61), 60)).toBeNull();
  });

  it('keeps categories one level deep', () => {
    const base = { id: 'c', parentOfParent: null, hasChildren: false };
    expect(parentError({ ...base, parentId: null })).toBeNull();
    expect(parentError({ ...base, parentId: 'p' })).toBeNull();
    expect(
      parentError({ ...base, parentId: 'p', parentOfParent: undefined }),
    ).toBe('Escolha uma categoria da lista.');
    expect(parentError({ ...base, parentId: 'c' })).toBe(
      'Uma categoria não fica dentro dela mesma.',
    );
    expect(parentError({ ...base, parentId: 'p', parentOfParent: 'g' })).toBe(
      'Escolha uma categoria principal: as categorias têm um nível só.',
    );
    expect(parentError({ ...base, parentId: 'p', hasChildren: true })).toBe(
      'Esta categoria tem subcategorias, então fica no nível principal.',
    );
  });

  it('moves an id to a position among its siblings', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(moveToPosition(ids, 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveToPosition(ids, 'a', 3)).toEqual(['b', 'c', 'd', 'a']);
    expect(moveToPosition(ids, 'b', 2)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveToPosition(ids, 'b', 1)).toEqual(ids);
    expect(moveToPosition(ids, 'c', 99)).toEqual(['a', 'b', 'd', 'c']);
    expect(moveToPosition(ids, 'c', -4)).toEqual(['c', 'a', 'b', 'd']);
    expect(moveToPosition(ids, 'c', 1.7)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveToPosition(ids, 'x', 0)).toEqual(ids);
  });

  it('reorders one sibling group and keeps the others in place', () => {
    const items = [
      { id: 'a', parentId: null },
      { id: 'a1', parentId: 'a' },
      { id: 'a2', parentId: 'a' },
      { id: 'b', parentId: null },
      { id: 'b1', parentId: 'b' },
      { id: 'c', parentId: null },
    ];
    const ids = (list: { id: string }[]) => list.map((item) => item.id);
    expect(ids(reorderSiblings(items, 'c', 0))).toEqual([
      'c',
      'a1',
      'a2',
      'a',
      'b1',
      'b',
    ]);
    expect(ids(reorderSiblings(items, 'a2', 0))).toEqual([
      'a',
      'a2',
      'a1',
      'b',
      'b1',
      'c',
    ]);
    expect(reorderSiblings(items, 'x', 0)).toEqual(items);
  });

  it('counts products', () => {
    expect(productCountText(0)).toBe('Nenhum produto');
    expect(productCountText(1)).toBe('1 produto');
    expect(productCountText(2)).toBe('2 produtos');
  });
});
