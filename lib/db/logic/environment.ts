const PRODUCTION_DATABASE = 'nardini_prod';

const SEED_DATABASES = new Set(['nardini_dev', 'nardini_test', 'nardini_stg']);

/** Database name the production context must be connected to. Other contexts are not checked. */
export function expectedDatabaseName(
  context: string | undefined,
): string | null {
  if (context === 'production') return PRODUCTION_DATABASE;
  return null;
}

/** Seed and reset are allowed only on databases that never hold real customer data. */
export function isSeedDatabase(name: string): boolean {
  return SEED_DATABASES.has(name);
}

/**
 * Every seed database gets the `base` data: two roles, fictional
 * catalog brands and products, their stock, suppliers and purchases. Only `test` adds the users,
 * invitations, and audit events that E2E needs; elsewhere `users` stays
 * empty, so the first Google sign-in can claim the admin.
 */
export type SeedProfile = 'base' | 'test';

export function seedProfile(name: string): SeedProfile | null {
  if (!isSeedDatabase(name)) return null;
  return name === 'nardini_test' ? 'test' : 'base';
}

/** UTC ISO 8601, the form timestamps use once they leave Postgres. */
export function toUtcIso(value: Date): string {
  if (Number.isNaN(value.getTime())) {
    throw new Error('Invalid date.');
  }
  return value.toISOString();
}

/** Converts a Postgres timestamptz text value into a UTC ISO 8601 string. */
export function postgresTimestamptzToIso(value: string): string {
  return toUtcIso(new Date(value));
}
