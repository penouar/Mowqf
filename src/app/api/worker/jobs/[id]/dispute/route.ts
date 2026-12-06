import { z } from 'zod';
import { body, route } from '@/lib/api';
import { openDispute } from '@/lib/jobs';
export const POST = route(async ({ req, user, params }) => {
  const b = z.object({ reason: z.string(), note: z.string().default('') }).parse(await body(req));
  return openDispute(user, params.id, '', b.reason, b.note);
}, 'WORKER');
