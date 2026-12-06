import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import * as schema from './schema';

// Single shared connection (survives Next.js hot reloads in dev).
const g = globalThis as unknown as { __mowqfDb?: ReturnType<typeof drizzle<typeof schema>> };
export const db = g.__mowqfDb ?? drizzle(createClient({ url: process.env.DATABASE_URL || 'file:./mowqf.db', authToken: process.env.DATABASE_AUTH_TOKEN }), { schema });
if (process.env.NODE_ENV !== 'production') g.__mowqfDb = db;
export * from './schema';
