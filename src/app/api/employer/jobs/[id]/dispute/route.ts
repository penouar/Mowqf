import { z } from 'zod';
import { AppError, body, route } from '@/lib/api';
import * as J from '@/lib/jobs';
import { SANDBOX_OTP } from '@/lib/config';

export const POST = route(async ({ req, user, params }) => {
  const b: any = await body(req);
  const d = z.object({ applicationId: z.string(), reason: z.string(), note: z.string().default('') }).parse(b);
  return J.openDispute(user, params.id, d.applicationId, d.reason, d.note);
}, 'EMPLOYER');
