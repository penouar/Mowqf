import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, users } from '@/db';
import { AppError, body, errorResponse, json } from '@/lib/api';
import { setSession } from '@/lib/session';
import { normPhone } from '@/lib/cih/mock';
import { SANDBOX_OTP } from '@/lib/config';

// Login = phone + OTP (sandbox OTP 123456). Unknown phone -> the app starts onboarding.
export async function POST(req: Request) {
  try {
    const b = z.object({ phone: z.string().min(9), otp: z.string() }).parse(await body(req));
    if (b.otp !== SANDBOX_OTP) throw new AppError(422, 'OTP_INVALID', 'Wrong code');
    const u = (await db.select().from(users).where(eq(users.phone, normPhone(b.phone))))[0];
    if (!u) return json({ needsSignup: true });
    await setSession(u.id);
    return json({ user: { id: u.id, role: u.role } });
  } catch (e) {
    return errorResponse(e);
  }
}
