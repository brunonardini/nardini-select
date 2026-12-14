import { describe, expect, it } from 'vitest';

import {
  dayStart,
  formatDay,
  nextDay,
  parseDay,
  saoPauloDay,
} from './sao-paulo';

describe('parseDay', () => {
  it('accepts real days only', () => {
    expect(parseDay('2026-12-12')).toBe('2026-12-12');
    expect(parseDay('2026-02-31')).toBeNull();
    expect(parseDay('2026-13-01')).toBeNull();
    expect(parseDay('12/12/2026')).toBeNull();
  });
});

describe('nextDay', () => {
  it('crosses months and years', () => {
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
  });
});

describe('dayStart', () => {
  it('starts the day at midnight in São Paulo', () => {
    expect(dayStart('2026-12-12')).toBe('2026-12-12T03:00:00.000Z');
  });

  it('handles the days daylight saving time started and ended', () => {
    // 2018-11-04 started at 01:00; 2018-02-18 had 23:00 twice before it.
    expect(dayStart('2018-11-04')).toBe('2018-11-04T03:00:00.000Z');
    expect(dayStart('2018-02-18')).toBe('2018-02-18T03:00:00.000Z');
    expect(dayStart('2018-12-01')).toBe('2018-12-01T02:00:00.000Z');
  });
});

describe('saoPauloDay', () => {
  it('changes at midnight in São Paulo, not in UTC', () => {
    expect(saoPauloDay(new Date('2026-12-13T02:59:59.999Z'))).toBe(
      '2026-12-12',
    );
    expect(saoPauloDay(new Date('2026-12-13T03:00:00.000Z'))).toBe(
      '2026-12-13',
    );
  });
});

describe('formatDay', () => {
  it('writes the day in pt-BR', () => {
    expect(formatDay('2026-12-03')).toBe('03/12/2026');
  });
});
