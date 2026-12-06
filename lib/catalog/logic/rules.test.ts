import { describe, expect, it } from 'vitest';

import { entityName, neighbor, parentError, productCountText } from './rules';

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

  it('finds the sibling to swap with', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(neighbor(list, 'b', 'up')).toEqual({ id: 'a' });
    expect(neighbor(list, 'b', 'down')).toEqual({ id: 'c' });
    expect(neighbor(list, 'a', 'up')).toBeNull();
    expect(neighbor(list, 'c', 'down')).toBeNull();
    expect(neighbor(list, 'x', 'up')).toBeNull();
  });

  it('counts products', () => {
    expect(productCountText(0)).toBe('Nenhum produto');
    expect(productCountText(1)).toBe('1 produto');
    expect(productCountText(2)).toBe('2 produtos');
  });
});
