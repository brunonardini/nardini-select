import { describe, expect, it } from 'vitest';

import {
  balanceCountText,
  balanceHref,
  balancePage,
  parseBalanceQuery,
  variantChoices,
  variantState,
  type StockVariant,
} from './balances-query';

const variant = (
  id: string,
  title: string,
  changes: Partial<StockVariant> = {},
): StockVariant => ({
  id,
  title,
  sku: `SKU-${id}`,
  searchText: `${title.toLowerCase()} marca sku-${id}`,
  productType: 'brinquedo',
  productStatus: 'active',
  isActive: true,
  ...changes,
});

const variants = [
  variant('b', 'Bola'),
  variant('a', 'Apito'),
  variant('c', 'Corda', { productStatus: 'draft' }),
  variant('d', 'Disco', { productStatus: 'archived' }),
  variant('e', 'Escova', { isActive: false }),
  variant('k', 'Kit', { productType: 'kit' }),
];
const balances = new Map([
  ['b', 2],
  ['c', 7],
  ['e', 1],
]);
const ids = (params: Record<string, string>) =>
  balancePage(variants, balances, parseBalanceQuery(params)).items.map(
    (item) => item.id,
  );

describe('parseBalanceQuery', () => {
  it('reads every parameter and writes the same address', () => {
    const params = {
      busca: ' bola ',
      situacao: ['com-estoque', 'x'],
      ordem: 'saldo',
      direcao: 'desc',
      pagina: '2',
      por_pagina: '24',
    };
    const query = parseBalanceQuery(params);
    expect(query).toEqual({
      search: 'bola',
      stock: 'com-estoque',
      sort: 'saldo',
      direction: 'desc',
      page: 2,
      pageSize: 24,
    });
    expect(balanceHref(query)).toBe(
      '/admin/estoque?busca=bola&situacao=com-estoque&ordem=saldo&direcao=desc&pagina=2&por_pagina=24',
    );
  });

  it('falls back to the defaults', () => {
    const query = parseBalanceQuery({
      situacao: 'nope',
      ordem: 'nope',
      pagina: '0',
      por_pagina: '7',
    });
    expect(query).toEqual(parseBalanceQuery({}));
    expect(balanceHref(query)).toBe('/admin/estoque');
    expect(parseBalanceQuery({ pagina: 'x' }).page).toBe(1);
  });
});

describe('balancePage', () => {
  it('hides kits, and archived or inactive variants without units', () => {
    expect(ids({})).toEqual(['a', 'b', 'c', 'e']);
    expect(
      balancePage(variants, new Map([['d', 1]]), parseBalanceQuery({})).items,
    ).toContainEqual({
      id: 'd',
      title: 'Disco',
      sku: 'SKU-d',
      state: 'Arquivado',
      balance: 1,
    });
  });

  it('searches every word, whatever the accents or case', () => {
    expect(ids({ busca: 'MÁRCA bola' })).toEqual(['b']);
    expect(ids({ busca: 'sku-c' })).toEqual(['c']);
    expect(ids({ busca: 'bola corda' })).toEqual([]);
  });

  it('filters by stock', () => {
    expect(ids({ situacao: 'com-estoque' })).toEqual(['b', 'c', 'e']);
    expect(ids({ situacao: 'sem-estoque' })).toEqual(['a']);
  });

  it('sorts by name or balance, both ways', () => {
    expect(ids({ direcao: 'desc' })).toEqual(['e', 'c', 'b', 'a']);
    expect(ids({ ordem: 'saldo' })).toEqual(['a', 'e', 'b', 'c']);
    expect(ids({ ordem: 'saldo', direcao: 'desc' })).toEqual([
      'c',
      'b',
      'e',
      'a',
    ]);
  });

  it('sorts equal balances by name', () => {
    const page = balancePage(
      variants,
      new Map([['b', 2]]),
      parseBalanceQuery({ ordem: 'saldo' }),
    );
    expect(page.items.map((item) => item.id)).toEqual(['a', 'c', 'b']);
  });

  it('keeps a stable order for equal titles', () => {
    const same = [variant('2', 'Bola'), variant('1', 'Bola')];
    const page = (rows: StockVariant[]) =>
      balancePage(rows, new Map(), parseBalanceQuery({})).items.map(
        (item) => item.id,
      );
    expect(page(same)).toEqual(['1', '2']);
    expect(page([...same].reverse())).toEqual(['1', '2']);
  });

  it('pages the result and clamps the page', () => {
    const many = Array.from({ length: 13 }, (_, index) =>
      variant(String(index + 10), `Item ${index + 1}`),
    );
    const page = balancePage(
      many,
      new Map(),
      parseBalanceQuery({ pagina: '9' }),
    );
    expect(page).toMatchObject({ total: 13, page: 2 });
    expect(page.items.map((item) => item.title)).toEqual(['Item 13']);
    expect(balancePage([], new Map(), parseBalanceQuery({}))).toEqual({
      items: [],
      total: 0,
      page: 1,
    });
  });
});

describe('variant texts', () => {
  it('shows the state next to the title in pickers, kits left out', () => {
    expect(variantState(variants[4]!)).toBe('Ativo · variante inativa');
    expect(
      variantChoices([
        variants[2]!,
        variant('s', 'Sino', { sku: null }),
        variants[5]!,
      ]),
    ).toEqual([
      { value: 'c', label: 'Corda · SKU-c (Rascunho)' },
      { value: 's', label: 'Sino (Ativo)' },
    ]);
  });

  it('counts results', () => {
    expect(balanceCountText(0)).toBe('Nenhum resultado');
    expect(balanceCountText(1)).toBe('1 variante encontrada');
    expect(balanceCountText(2)).toBe('2 variantes encontradas');
  });
});
