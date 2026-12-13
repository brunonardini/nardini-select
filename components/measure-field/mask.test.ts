import { describe, expect, it } from 'vitest';

import { maskDecimal } from './mask';

describe('maskDecimal', () => {
  it.each([
    ['', 1, ''],
    ['12', 1, '12'],
    ['4,5', 1, '4,5'],
    ['4.5', 1, '4,5'],
    ['4,55', 1, '4,5'],
    ['4,', 1, '4,'],
    [',5', 1, '0,5'],
    ['4,5,6', 2, '4,56'],
    ['1.000,5', 1, '1000,5'],
    ['-4 kg', 1, '4'],
    ['1.500 g', 0, '1500'],
    ['4,5', 0, '4'],
    ['abc', 0, ''],
  ])('turns “%s” with %i places into “%s”', (raw, decimals, masked) => {
    expect(maskDecimal(raw, decimals)).toBe(masked);
  });
});
