import { describe, expect, it } from 'vitest';

import { decodeCursor, encodeCursor } from './cursor';

const ID = 'a1d10000-0000-4000-8000-000000000010';
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');

describe('time cursor', () => {
  it('round-trips a cursor', () => {
    const cursor = { occurredAt: '2026-06-01T12:00:00.000Z', id: ID };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('ignores a missing or broken one', () => {
    expect(decodeCursor('')).toBeNull();
    expect(decodeCursor('%%%')).toBeNull();
    expect(decodeCursor(encode(null))).toBeNull();
    expect(decodeCursor(encode({ occurredAt: '2026-06-01' }))).toBeNull();
    expect(decodeCursor(encode({ occurredAt: 'nope', id: ID }))).toBeNull();
    expect(
      decodeCursor(encode({ occurredAt: '2026-06-01', id: 'nope' })),
    ).toBeNull();
  });
});
