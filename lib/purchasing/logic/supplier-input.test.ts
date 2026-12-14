import { describe, expect, it } from 'vitest';

import { checkSupplier, purchaseCountText } from './supplier-input';

describe('checkSupplier', () => {
  it('tidies the name and normalizes either format of CNPJ', () => {
    expect(
      checkSupplier({ name: '  Campo   Manso ', cnpj: '11.222.333/0001-81' }),
    ).toEqual({ ok: true, name: 'Campo Manso', cnpj: '11222333000181' });
    expect(checkSupplier({ name: 'A', cnpj: '12.abc.345/01de-35' })).toEqual({
      ok: true,
      name: 'A',
      cnpj: '12ABC34501DE35',
    });
    expect(checkSupplier({ name: 'A', cnpj: ' ' })).toEqual({
      ok: true,
      name: 'A',
      cnpj: null,
    });
  });

  it('refuses a missing or long name and a wrong CNPJ', () => {
    expect(checkSupplier({ name: ' ', cnpj: '123' })).toEqual({
      ok: false,
      errors: {
        name: 'Informe um nome de até 100 caracteres.',
        cnpj: 'Confira o CNPJ: os dígitos verificadores não batem.',
      },
    });
    expect(checkSupplier({ name: 'a'.repeat(101), cnpj: '' }).ok).toBe(false);
    expect(checkSupplier({ name: 'A', cnpj: '11222333000182' }).ok).toBe(false);
  });

  it('counts purchases in words', () => {
    expect([0, 1, 2].map(purchaseCountText)).toEqual([
      'Nenhuma compra',
      '1 compra',
      '2 compras',
    ]);
  });
});
