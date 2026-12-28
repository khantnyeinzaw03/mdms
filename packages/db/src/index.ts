import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

export * from './schema';

export type Database = NodePgDatabase<typeof schema>;
