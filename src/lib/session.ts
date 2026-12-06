// Minimal demo session: an httpOnly cookie holding the user id (no passwords in the MVP;
// login = phone + sandbox OTP, or the demo switcher).
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db, users, User } from '@/db';

export const SESSION_COOKIE = 'mowqf_uid';

export async function currentUser(): Promise<User | null> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!id) return null;
  return (await db.select().from(users).where(eq(users.id, id)))[0] ?? null;
}

export async function setSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, userId, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
