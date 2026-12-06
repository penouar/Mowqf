import { z } from 'zod';
import { AppError, body, route } from '@/lib/api';
import * as J from '@/lib/jobs';
import { SANDBOX_OTP } from '@/lib/config';

export const POST = route(async ({ req, user, params }) => {
  const b: any = await body(req);
  const { action } = z.object({ action: z.enum(['confirm', 'decline', 'unconfirm']) }).parse(b);
  await J.setApplicant(user, params.id, params.appId, action);
  return { ok: true };
}, 'EMPLOYER');
