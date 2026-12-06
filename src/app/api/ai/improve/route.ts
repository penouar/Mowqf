import { z } from 'zod';
import { body, route } from '@/lib/api';
import { improveRequirements } from '@/lib/ai';

export const POST = route(async ({ req }) => {
  const b = z.object({ category: z.string(), description: z.string().default(''), lang: z.enum(['ar', 'fr']), hours: z.number(), days: z.number(), workers: z.number(), wage: z.number() }).parse(await body(req));
  return improveRequirements(b);
}, 'EMPLOYER');
