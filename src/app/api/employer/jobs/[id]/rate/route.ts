import { z } from 'zod';
import { AppError, body, route } from '@/lib/api';
import * as J from '@/lib/jobs';
import { SANDBOX_OTP } from '@/lib/config';

export const POST = route(async ({ req, user, params }) => {
  const b: any = await body(req);
  const r = z.object({ applicationId: z.string(), stars: z.number().int().min(1).max(5), favorite: z.boolean().optional() }).parse(b);
  await J.rateWorker(user, params.id, r.applicationId, r.stars, r.favorite);
  return { ok: true };
}, 'EMPLOYER');
