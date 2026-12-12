import { describe, expect, it } from 'vitest';

import {
  clearedQuery,
  parseProductQuery,
  productFilterCount,
  productListHref,
} from './list-query';

const CATEGORY = 'A1D30000-0000-4000-8000-000000000002';
const BRAND = 'a1d50000-0000-4000-8000-000000000001';

describe('product list query', () => {
  it('falls back to the defaults', () => {
    const query = parseProductQuery({
      estado: 'perdido',
      categoria: 'x',
      tipo: 'remedio',
      ordem: 'preco',
      direcao: 'lado',
      pagina: '0',
      por_pagina: '7',
    });
    expect(query).toEqual({
      search: '',
      status: null,
      categoryId: null,
      brandId: null,
      type: null,
      sort: 'alteracao',
      direction: 'desc',
      page: 1,
      pageSize: 12,
    });
    expect(productListHref(query)).toBe('/admin/catalogo');
    expect(productFilterCount(query)).toBe(0);
  });

  it('ignores a status that only names an inherited object key', () => {
    expect(parseProductQuery({ estado: 'toString' }).status).toBeNull();
    expect(parseProductQuery({ estado: 'constructor' }).status).toBeNull();
  });

  it('reads and writes every value', () => {
    const query = parseProductQuery({
      busca: [' kong ', 'ignored'],
      estado: 'ativo',
      categoria: CATEGORY,
      marca: BRAND,
      tipo: 'brinquedo',
      ordem: 'estado',
      direcao: 'asc',
      pagina: '3',
      por_pagina: '24',
    });
    expect(query).toMatchObject({
      search: 'kong',
      status: 'ativo',
      categoryId: CATEGORY.toLowerCase(),
      brandId: BRAND,
      type: 'brinquedo',
      sort: 'estado',
      direction: 'asc',
      page: 3,
      pageSize: 24,
    });
    expect(productFilterCount(query)).toBe(4);
    const href = productListHref(query);
    expect(href).toBe(
      `/admin/catalogo?busca=kong&estado=ativo&categoria=${CATEGORY.toLowerCase()}&marca=${BRAND}&tipo=brinquedo&ordem=estado&direcao=asc&pagina=3&por_pagina=24`,
    );
    expect(clearedQuery(query)).toMatchObject({
      search: '',
      status: null,
      sort: 'estado',
      direction: 'asc',
      page: 1,
      pageSize: 24,
    });
  });

  it('sorts names from A to Z unless told otherwise', () => {
    expect(parseProductQuery({ ordem: 'nome' }).direction).toBe('asc');
    expect(
      parseProductQuery({ ordem: 'nome', direcao: 'desc' }).direction,
    ).toBe('desc');
  });
});
