import { describe, expect, it } from 'vitest';

import { formatCnpj, isCnpj, normalizeCnpj } from './cnpj';

describe('cnpj', () => {
  it('checks numbers made of digits', () => {
    expect(isCnpj('11222333000181')).toBe(true);
    expect(isCnpj('00000000000191')).toBe(true);
    expect(isCnpj('33000167000101')).toBe(true);
    expect(isCnpj('11222333000182')).toBe(false);
    expect(isCnpj('11222333000191')).toBe(false);
    expect(isCnpj('11111111111111')).toBe(false);
    expect(isCnpj('1122233300018')).toBe(false);
  });

  it('checks numbers with letters', () => {
    // The example Receita Federal publishes for the new format.
    expect(isCnpj('12ABC34501DE35')).toBe(true);
    expect(isCnpj('12ABC34501DE36')).toBe(false);
    expect(isCnpj('12ABC34501DE45')).toBe(false);
    expect(isCnpj('12ABD34501DE35')).toBe(false);
    expect(isCnpj('12ABC34501DEA5')).toBe(false);
    expect(isCnpj('12abc34501de35')).toBe(false);
  });

  it('normalizes case and punctuation, and keeps anything else', () => {
    expect(normalizeCnpj('11.222.333/0001-81')).toBe('11222333000181');
    expect(normalizeCnpj(' 12.abc.345/01de-35 ')).toBe('12ABC34501DE35');
    expect(normalizeCnpj('11222333000181#')).toBe('11222333000181#');
    expect(normalizeCnpj('  ')).toBe('');
  });

  it('formats both formats', () => {
    expect(formatCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatCnpj('12ABC34501DE35')).toBe('12.ABC.345/01DE-35');
    expect(formatCnpj('112')).toBe('112');
  });
});
