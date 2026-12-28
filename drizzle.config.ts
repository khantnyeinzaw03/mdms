import { defineConfig, type Config } from 'drizzle-kit';

const config: Config = defineConfig({
  schema: './packages/db/src/schema',
  out: './packages/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});

export default config;
