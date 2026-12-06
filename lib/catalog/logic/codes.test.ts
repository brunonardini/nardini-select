import { describe, expect, it } from 'vitest';

import {
  digitsOnly,
  formatCnpj,
  isCnpj,
  isGtin,
  isSku,
  normalizeSku,
} from './codes';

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

  it('checks CNPJ digits', () => {
    expect(isCnpj('11222333000181')).toBe(true);
    expect(isCnpj('11222333000182')).toBe(false);
    expect(isCnpj('11222333000191')).toBe(false);
    expect(isCnpj('11111111111111')).toBe(false);
    expect(isCnpj('1122233300018')).toBe(false);
    expect(isCnpj('00000000000191')).toBe(true);
    expect(isCnpj('33000167000101')).toBe(true);
    expect(digitsOnly('11.222.333/0001-81')).toBe('11222333000181');
    expect(formatCnpj('11222333000181')).toBe('11.222.333/0001-81');
  });

  it('normalizes SKUs', () => {
    expect(normalizeSku(' bf-01 ')).toBe('BF-01');
    expect(isSku('BF-01_A.2')).toBe(true);
    expect(isSku('-BF')).toBe(false);
    expect(isSku('A'.repeat(41))).toBe(false);
  });
});
