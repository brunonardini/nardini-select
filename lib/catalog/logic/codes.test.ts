import { describe, expect, it } from 'vitest';

import { digitsOnly, isGtin, isSku, normalizeSku } from './codes';

describe('codes', () => {
  it('checks the GTIN check digit', () => {
    expect(isGtin('7891000315507')).toBe(true);
    expect(isGtin('7891000315508')).toBe(false);
    expect(isGtin('96385074')).toBe(true);
    expect(isGtin('036000291452')).toBe(true);
    expect(isGtin('17891000315504')).toBe(true);
    expect(isGtin('12345')).toBe(false);
    expect(isGtin('abcdefgh')).toBe(false);
  });

  it('keeps only digits', () => {
    expect(digitsOnly('789 1000-315507')).toBe('7891000315507');
  });

  it('normalizes SKUs', () => {
    expect(normalizeSku(' bf-01 ')).toBe('BF-01');
    expect(isSku('BF-01_A.2')).toBe(true);
    expect(isSku('-BF')).toBe(false);
    expect(isSku('A'.repeat(41))).toBe(false);
  });
});
