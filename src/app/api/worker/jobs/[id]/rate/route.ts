import { z } from 'zod';
import { body, route } from '@/lib/api';
import { rateEmployer } from '@/lib/jobs';
export const POST = route(async ({ req, user, params }) => {
  const { stars } = z.object({ stars: z.number().int().min(1).max(5) }).parse(await body(req));
  await rateEmployer(user, params.id, stars);
  return { ok: true };
}, 'WORKER');
