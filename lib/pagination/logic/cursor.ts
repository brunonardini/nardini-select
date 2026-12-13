const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The last row of a page ordered by time and id, newest first. */
export type TimeCursor = {
  occurredAt: string;
  id: string;
};

export function encodeCursor(cursor: TimeCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/** The cursor in an address, or null when it is missing or broken. */
export function decodeCursor(value: string): TimeCursor | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    );
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as { occurredAt?: unknown; id?: unknown };
    if (
      typeof record.occurredAt !== 'string' ||
      typeof record.id !== 'string'
    ) {
      return null;
    }
    if (Number.isNaN(Date.parse(record.occurredAt)) || !UUID.test(record.id)) {
      return null;
    }
    return { occurredAt: record.occurredAt, id: record.id };
  } catch {
    return null;
  }
}
