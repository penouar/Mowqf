export const dynamic = 'force-dynamic';
import { desc, eq } from 'drizzle-orm';
import { cihCallLogs, db, disputes, jobs } from '@/db';
import { errorResponse, json } from '@/lib/api';
import { escrowRails, cihMode } from '@/lib/cih/client';
import { jobSummary } from '@/lib/jobs';

// Demo back-office (no auth in the MVP): CIH call log, escrow balance, open disputes.
export async function GET(req: Request) {
  try {
    const limit = Number(new URL(req.url).searchParams.get('limit') || 80);
    const logs = await db.select().from(cihCallLogs).orderBy(desc(cihCallLogs.createdAt)).limit(limit);
    const open = await db.select().from(disputes).where(eq(disputes.status, 'OPEN')).orderBy(desc(disputes.createdAt));
    const js = await db.select().from(jobs);
    let escrowBalance: number | null = null;
    try { escrowBalance = await escrowRails.mowqfBalance(); } catch { /* not seeded */ }
    return json({ mode: cihMode, escrowBalance, logs, disputes: open.map((d) => ({ ...d, job: jobSummary(js.find((j) => j.id === d.jobId)!) })) });
  } catch (e) {
    return errorResponse(e);
  }
}
