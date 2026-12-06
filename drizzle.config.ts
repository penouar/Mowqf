import type { Config } from 'drizzle-kit';

const url = process.env.DATABASE_URL || 'file:./mowqf.db';
const authToken = process.env.DATABASE_AUTH_TOKEN;

export default {
  schema: './src/db/schema.ts',
  dialect: 'turso',
  dbCredentials: authToken ? { url, authToken } : { url },
} satisfies Config;
