import { describe, expect, it } from 'vitest';

import {
  parsePurchaseQuery,
  purchaseFilterCount,
  purchaseHref,
  purchaseResultText,
  purchasesHref,
  receivePurchaseHref,
} from './list-query';

const ID = 'a1d10000-0000-4000-8000-000000000010';

describe('purchase query', () => {
  it('starts with the newest purchases and no filter', () => {
    const query = parsePurchaseQuery({});
    expect(query).toEqual({
      supplierId: null,
      status: null,
      direction: 'desc',
      page: 1,
      pageSize: 12,
    });
    expect(purchasesHref(query)).toBe('/admin/compras');
    expect(purchaseFilterCount(query)).toBe(0);
  });

  it('keeps valid values in the address', () => {
    const query = parsePurchaseQuery({
      fornecedor: [ID.toUpperCase()],
      estado: 'recebida',
      direcao: 'asc',
      pagina: '3',
      por_pagina: '24',
    });
    expect(purchasesHref(query)).toBe(
      `/admin/compras?fornecedor=${ID}&estado=recebida&direcao=asc&pagina=3&por_pagina=24`,
    );
    expect(purchaseFilterCount(query)).toBe(2);
  });

  it('drops invalid values', () => {
    expect(
      parsePurchaseQuery({
        fornecedor: 'Campo Manso',
        estado: 'toString',
        direcao: 'x',
        pagina: '0',
        por_pagina: '13',
      }),
    ).toEqual(parsePurchaseQuery({}));
  });

  it('writes the address of a purchase and the result count', () => {
    expect(purchaseHref(ID)).toBe(`/admin/compras/${ID}`);
    expect(receivePurchaseHref(ID)).toBe(`/admin/compras/${ID}/receber`);
    expect([0, 1, 2].map(purchaseResultText)).toEqual([
      'Nenhum resultado',
      '1 compra encontrada',
      '2 compras encontradas',
    ]);
  });
});
