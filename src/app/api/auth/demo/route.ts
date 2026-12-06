export const dynamic = 'force-dynamic';
import { asc, eq } from 'drizzle-orm';
import { db, users } from '@/db';
import { AppError, body, errorResponse, json } from '@/lib/api';
import { setSession } from '@/lib/session';
import { maskName } from '@/lib/jobs';
import { tierOf } from '@/lib/scoring';

// Demo switcher: list accounts and log in instantly as one of them.
export async function GET() {
  const all = await db.select().from(users).orderBy(asc(users.createdAt));
  return json(all.map((u) => ({
    id: u.id, role: u.role, name: u.name, short: maskName(u.name), businessName: u.businessName, isBusiness: u.isBusiness,
    skills: JSON.parse(u.skills || '[]'), rating: u.ratingCount ? u.ratingAvg : null, tier: tierOf(u.loyaltyPoints), phone: u.phone,
  })));
}

export async function POST(req: Request) {
  try {
    const { userId } = await body<{ userId: string }>(req);
    const u = (await db.select().from(users).where(eq(users.id, userId)))[0];
    if (!u) throw new AppError(404, 'NOT_FOUND', 'User not found');
    await setSession(u.id);
    return json({ user: { id: u.id, role: u.role } });
  } catch (e) {
    return errorResponse(e);
  }
}
