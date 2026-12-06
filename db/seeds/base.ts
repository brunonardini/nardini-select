import type { Kysely, Transaction } from 'kysely';

import type { DB } from '../schema';

import { ATENDIMENTO_ROLE_ID, ESTOQUE_ROLE_ID } from './ids.ts';

type Database = Kysely<DB> | Transaction<DB>;

const CREATED_AT = '2026-06-01T12:00:00.000Z';

/** Data every seed database gets. */
export async function seedBase(db: Database): Promise<void> {
  await db
    .insertInto('roles')
    .values([
      {
        id: ATENDIMENTO_ROLE_ID,
        name: 'atendimento',
        is_system: false,
        created_at: CREATED_AT,
        updated_at: CREATED_AT,
      },
      {
        id: ESTOQUE_ROLE_ID,
        name: 'estoque',
        is_system: false,
        created_at: CREATED_AT,
        updated_at: CREATED_AT,
      },
    ])
    .execute();
}
