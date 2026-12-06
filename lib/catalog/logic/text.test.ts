import { describe, expect, it } from 'vitest';

import {
  fold,
  isSlug,
  RESERVED_SLUGS,
  searchText,
  slugify,
  tidy,
  uniqueSlug,
} from './text';

describe('text helpers', () => {
  it('folds case and accents and tidies spaces', () => {
    expect(fold('Petiscos NATURAIS à Vácuo')).toBe('petiscos naturais a vacuo');
    expect(tidy('  Peitoral   H  ')).toBe('Peitoral H');
  });

  it('builds slugs within the limit, with a fallback', () => {
    expect(slugify('Peitoral H — Couro & Lã!')).toBe('peitoral-h-couro-la');
    expect(slugify('!!!', 'produto')).toBe('produto');
    expect(slugify('!!!')).toBe('item');
    const long = slugify(`${'a'.repeat(79)} b`);
    expect(long).toBe('a'.repeat(79));
    expect(isSlug('peitoral-h')).toBe(true);
    expect(isSlug('Peitoral')).toBe(false);
    expect(isSlug('a'.repeat(81))).toBe(false);
  });

  it('appends a free suffix and skips reserved words', () => {
    expect(uniqueSlug('coleira', new Set())).toBe('coleira');
    expect(uniqueSlug('coleira', new Set(['coleira', 'coleira-2']))).toBe(
      'coleira-3',
    );
    expect(uniqueSlug('novo', new Set(), RESERVED_SLUGS)).toBe('novo-2');
    const base = `${'a'.repeat(78)}-b`;
    expect(uniqueSlug(base, new Set([base]))).toBe(`${'a'.repeat(78)}-2`);
  });

  it('joins name, brand and SKUs for search', () => {
    expect(
      searchText({
        name: 'Bifinho de Frango',
        brand: 'Nóbrega',
        skus: ['BF-1', null],
      }),
    ).toBe('bifinho de frango nobrega bf-1');
  });
});
