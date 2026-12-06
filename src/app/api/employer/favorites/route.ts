import { desc, eq, inArray } from 'drizzle-orm';
import { applications, db, favorites, jobs, users } from '@/db';
import { route } from '@/lib/api';
import { publicWorker } from '@/lib/jobs';

export const GET = route(async ({ user }) => {
  const favs = await db.select().from(favorites).where(eq(favorites.employerId, user.id)).orderBy(desc(favorites.createdAt));
  if (!favs.length) return [];
  const ws = await db.select().from(users).where(inArray(users.id, favs.map((f) => f.workerId)));
  const myJobs = await db.select().from(jobs).where(eq(jobs.employerId, user.id));
  const apps = myJobs.length ? await db.select().from(applications).where(inArray(applications.jobId, myJobs.map((j) => j.id))) : [];
  return favs.map((f) => {
    const w = ws.find((x) => x.id === f.workerId)!;
    const last = apps.filter((a) => a.workerId === w.id && a.paidAt).sort((a, b) => +b.paidAt! - +a.paidAt!)[0];
    return { ...publicWorker(w, { isFavorite: true }), lastPaidAt: last?.paidAt ?? null };
  });
}, 'EMPLOYER');
