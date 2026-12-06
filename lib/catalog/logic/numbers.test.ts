import { describe, expect, it } from 'vitest';

import {
  decimalText,
  formatPrice,
  parseDecimal,
  priceRange,
  variantCountText,
} from './numbers';

describe('numbers', () => {
  it('reads pt-BR decimals', () => {
    expect(parseDecimal(' 4,5 ', 1)).toBe(4.5);
    expect(parseDecimal('4.5', 1)).toBe(4.5);
    expect(parseDecimal('4,55', 1)).toBeUndefined();
    expect(parseDecimal('12', 0)).toBe(12);
    expect(parseDecimal('1,2', 0)).toBeUndefined();
    expect(parseDecimal('-1', 2)).toBeUndefined();
    expect(parseDecimal('  ', 2)).toBeNull();
  });

  it('writes stored numbers back for the form', () => {
    expect(decimalText('4.50')).toBe('4,5');
    expect(decimalText(12)).toBe('12');
    expect(decimalText(null)).toBe('');
    expect(decimalText('')).toBe('');
  });

  it('formats prices and ranges', () => {
    expect(formatPrice(12990)).toMatch(/^R\$\s129,90$/);
    expect(priceRange(null, null)).toBe('Sem preço');
    expect(priceRange(1000, 1000)).toMatch(/^R\$\s10,00$/);
    expect(priceRange(1000, 2550)).toMatch(/^R\$\s10,00 a R\$\s25,50$/);
  });

  it('counts variants', () => {
    expect(variantCountText(0)).toBe('Nenhuma variante');
    expect(variantCountText(1)).toBe('1 variante');
    expect(variantCountText(3)).toBe('3 variantes');
  });
});
