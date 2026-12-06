import { desc, eq, inArray } from 'drizzle-orm';
import { db, escrowEntries, jobs, users } from '@/db';
import { route } from '@/lib/api';
import { baas, wallet } from '@/lib/cih/client';
import { jobSummary, maskName } from '@/lib/jobs';

export const GET = route(async ({ user }) => {
  let balance = 0;
  let account: 'wallet' | 'pro' | null = null;
  if (user.baasAccountId) { balance = await baas.balance(user.baasAccountId); account = 'pro'; }
  else if (user.walletContractId) { balance = await wallet.balance(user.walletContractId); account = 'wallet'; }
  const myJobs = await db.select().from(jobs).where(eq(jobs.employerId, user.id));
  const rows = myJobs.length ? await db.select().from(escrowEntries).where(inArray(escrowEntries.jobId, myJobs.map((j) => j.id))).orderBy(desc(escrowEntries.createdAt)) : [];
  const workerIds = [...new Set(rows.map((r) => r.workerId).filter(Boolean))] as string[];
  const ws = workerIds.length ? await db.select().from(users).where(inArray(users.id, workerIds)) : [];
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const paidToWorkers = rows.filter((r) => ['RELEASE', 'STANDBY', 'CANCEL_COMP'].includes(r.type) && r.createdAt >= monthStart).reduce((s, r) => s + r.amount, 0);
  const fees = rows.filter((r) => r.type === 'FEE' && r.createdAt >= monthStart).reduce((s, r) => s + r.amount, 0);
  return {
    account, balance, rib: user.baasAccountId ? 'PRO' : user.walletContractId, monthPaid: paidToWorkers, monthFees: fees,
    receipts: rows.map((r) => {
      const j = myJobs.find((x) => x.id === r.jobId)!;
      const w = ws.find((x) => x.id === r.workerId);
      return { ...r, job: jobSummary(j), worker: w ? maskName(w.name) : null };
    }),
  };
}, 'EMPLOYER');
