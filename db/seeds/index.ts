import { Kysely, PostgresDialect, sql } from 'kysely';
import pg from 'pg';

import {
  postgresTimestamptzToIso,
  seedProfile,
} from '../../lib/db/logic/environment.ts';
import type { DB } from '../schema';

import { seedBase } from './base.ts';
import { seedCatalog } from './catalog.ts';
import { seedFake } from './fake.ts';
import { ADMIN_USER_ID } from './ids.ts';
import { seedInventory } from './inventory.ts';
import { seedPurchasing } from './purchasing.ts';
import { seedTestUsers } from './test-users.ts';

const TIMESTAMPTZ_OID = 1184;

pg.types.setTypeParser(TIMESTAMPTZ_OID, postgresTimestamptzToIso);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set.');
}

const db = new Kysely<DB>({
  dialect: new PostgresDialect({
    pool: new pg.Pool({ connectionString, max: 1 }),
  }),
});

try {
  const current = await sql<{
    current_database: string;
  }>`select current_database()`.execute(db);
  const name = current.rows[0]?.current_database;
  const profile = name ? seedProfile(name) : null;
  if (!name || !profile) {
    throw new Error(`Refusing to seed ${name ?? 'an unknown database'}.`);
  }

  await db.transaction().execute(async (trx) => {
    await seedBase(trx);
    await seedCatalog(trx);
    if (profile === 'test') {
      await seedTestUsers(trx);
      await seedFake(trx);
    }
    // Only the test database has a user to be the author.
    const authorId = profile === 'test' ? ADMIN_USER_ID : null;
    await seedInventory(trx, authorId);
    await seedPurchasing(trx, authorId);
  });

  console.log(`Seeded ${name} (${profile}).`);
} finally {
  await db.destroy();
}
