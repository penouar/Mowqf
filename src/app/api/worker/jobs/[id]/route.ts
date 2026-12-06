import { route } from '@/lib/api';
import { apply, settleDueJobs, withdraw, workerJobView } from '@/lib/jobs';
export const GET = route(async ({ user, params }) => {
  await settleDueJobs();
  return workerJobView(user, params.id);
}, 'WORKER');
export const POST = route(async ({ user, params }) => {
  await apply(user, params.id);
  return workerJobView(user, params.id);
}, 'WORKER');
export const DELETE = route(async ({ user, params }) => {
  await withdraw(user, params.id);
  return { ok: true };
}, 'WORKER');
