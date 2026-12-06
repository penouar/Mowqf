import { z } from 'zod';
import { body, route } from '@/lib/api';
import { createJob, employerJobs, settleDueJobs } from '@/lib/jobs';

export const GET = route(async ({ user }) => {
  await settleDueJobs();
  return employerJobs(user);
}, 'EMPLOYER');

const schema = z.object({
  category: z.string(), description: z.string().default(''), lang: z.enum(['ar', 'fr']), chips: z.array(z.string()).default([]),
  doneMeans: z.string().optional(), aiSummary: z.string().optional(),
  workLat: z.number(), workLng: z.number(), pickupLat: z.number(), pickupLng: z.number(), pickupLabel: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), hours: z.number().int(), days: z.number().int().min(1).max(30), workers: z.number().int().min(1).max(200),
  wage: z.number().int().min(1), backup: z.number().int().min(0).max(20).default(0), transport: z.boolean().default(false), favFirst: z.boolean().default(false), autoPick: z.boolean().default(false),
});

export const POST = route(async ({ req, user }) => {
  const job = await createJob(user, schema.parse(await body(req)));
  return { id: job.id };
}, 'EMPLOYER');
