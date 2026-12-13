import { describe, expect, it } from 'vitest';

import { encodeCursor } from '@/lib/pagination/logic/cursor';

import {
  movementFilterCount,
  movementsHref,
  NO_FILTERS,
  parseMovementQuery,
  variantStockHref,
} from './movements-query';

const ID = 'a1d40000-0000-4000-8000-000000000001';
const cursor = { occurredAt: '2026-12-12T12:00:00.000Z', id: ID };

describe('parseMovementQuery', () => {
  it('reads every filter and writes the same address', () => {
    const query = parseMovementQuery({
      variante: ID.toUpperCase(),
      tipo: 'saida',
      motivo: ['perda'],
      de: '2026-12-01',
      ate: '2026-12-12',
      cursor: encodeCursor(cursor),
    });
    expect(query).toEqual({
      filters: {
        variantId: ID,
        kind: 'exit',
        reason: 'perda',
        from: '2026-12-01',
        to: '2026-12-12',
      },
      range: {
        from: '2026-12-01T03:00:00.000Z',
        to: '2026-12-13T03:00:00.000Z',
      },
      cursor,
    });
    expect(movementFilterCount(query.filters)).toBe(5);
    expect(movementsHref(query.filters, query.cursor)).toBe(
      `/admin/estoque/movimentos?variante=${ID}&tipo=saida&motivo=perda&de=2026-12-01&ate=2026-12-12&cursor=${encodeCursor(cursor)}`,
    );
  });

  it('drops what is not valid', () => {
    const query = parseMovementQuery({
      variante: 'nope',
      tipo: 'toString',
      motivo: 'nope',
      de: '2026-02-31',
      cursor: '%%%',
    });
    expect(query).toEqual({
      filters: NO_FILTERS,
      range: { from: null, to: null },
      cursor: null,
    });
    expect(movementFilterCount(query.filters)).toBe(0);
    expect(movementsHref(query.filters, null)).toBe(
      '/admin/estoque/movimentos',
    );
  });

  it('accepts one day and refuses an inverted period', () => {
    const day = { de: '2026-12-12', ate: '2026-12-12' };
    expect(parseMovementQuery(day).range).toEqual({
      from: '2026-12-12T03:00:00.000Z',
      to: '2026-12-13T03:00:00.000Z',
    });
    expect(
      parseMovementQuery({ de: '2026-12-13', ate: '2026-12-12' }).range,
    ).toBeNull();
  });
});

describe('addresses', () => {
  it('writes the kind as a word', () => {
    expect(movementsHref({ ...NO_FILTERS, kind: 'entry' }, null)).toBe(
      '/admin/estoque/movimentos?tipo=entrada',
    );
  });

  it('points at a variant and a page of its history', () => {
    expect(variantStockHref(ID)).toBe(`/admin/estoque/${ID}`);
    expect(variantStockHref(ID, cursor)).toBe(
      `/admin/estoque/${ID}?cursor=${encodeCursor(cursor)}`,
    );
  });
});
