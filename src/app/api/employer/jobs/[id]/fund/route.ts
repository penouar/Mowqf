import { z } from 'zod';
import { AppError, body, route } from '@/lib/api';
import * as J from '@/lib/jobs';
import { SANDBOX_OTP } from '@/lib/config';

export const POST = route(async ({ req, user, params }) => {
  const b: any = await body(req);
  if (b.otp !== SANDBOX_OTP) throw new AppError(422, 'OTP_INVALID', 'Wrong OTP (sandbox: 123456)');
  const { route: r } = z.object({ route: z.enum(['wallet', 'pro', 'link']) }).parse(b);
  return J.fundJob(user, params.id, r);
}, 'EMPLOYER');
