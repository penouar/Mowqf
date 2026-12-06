export const dynamic = 'force-dynamic';
import { desc } from 'drizzle-orm';
import { cihCallLogs, db } from '@/db';
import { json } from '@/lib/api';
// Last CIH calls, for the "CIH" chip in the app header.
export async function GET() {
  const rows = await db.select().from(cihCallLogs).orderBy(desc(cihCallLogs.createdAt)).limit(8);
  return json(rows);
}
