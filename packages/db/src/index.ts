import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

export * from './schema';

export type Database = NodePgDatabase<typeof schema>;

/** The transaction-scoped client passed to `db.transaction(async (tx) => ...)`. */
export type DbTx = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Anything that can run queries: the pooled database or an open transaction. */
export type DbExecutor = Database | DbTx;
