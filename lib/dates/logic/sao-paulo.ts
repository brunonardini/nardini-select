const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day as `YYYY-MM-DD`, or null. */
export function parseDay(value: string): string | null {
  if (!DAY.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === value ? value : null;
}

export function nextDay(day: string): string {
  const parsed = new Date(`${day}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
}

const offsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Sao_Paulo',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

/** Local time minus UTC, in milliseconds, at an instant. */
function offsetAt(time: number): number {
  const part = Object.fromEntries(
    offsetFormat
      .formatToParts(new Date(time))
      .map(({ type, value }) => [type, Number(value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return (
    Date.UTC(
      part.year,
      part.month - 1,
      part.day,
      part.hour,
      part.minute,
      part.second,
    ) - time
  );
}

/**
 * The UTC instant a day starts in America/Sao_Paulo. The second guess
 * settles the days when daylight saving time started or ended at midnight.
 */
export function dayStart(day: string): string {
  const midnight = Date.parse(`${day}T00:00:00.000Z`);
  const guess = midnight - offsetAt(midnight);
  const start = Math.max(guess, midnight - offsetAt(guess));
  return new Date(start).toISOString();
}

/** The calendar day in America/Sao_Paulo at an instant. */
export function saoPauloDay(now: Date): string {
  return new Date(now.getTime() + offsetAt(now.getTime()))
    .toISOString()
    .slice(0, 10);
}

/** “13/12/2026”, from `YYYY-MM-DD`. */
export function formatDay(day: string): string {
  return day.split('-').reverse().join('/');
}
