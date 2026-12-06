import { z } from 'zod';
import { body, route } from '@/lib/api';
import { checkIn } from '@/lib/jobs';
export const POST = route(async ({ req, user, params }) => {
  const b = z.object({ method: z.enum(['GPS', 'QR']), code: z.string().optional(), lat: z.number().optional(), lng: z.number().optional() }).parse(await body(req));
  return checkIn(user, params.id, b.method, b.code, b.lat, b.lng);
}, 'WORKER');
