import { route } from '@/lib/api';
import { settleDueJobs, workerMyJobs } from '@/lib/jobs';
export const GET = route(async ({ user }) => {
  await settleDueJobs();
  return workerMyJobs(user);
}, 'WORKER');
