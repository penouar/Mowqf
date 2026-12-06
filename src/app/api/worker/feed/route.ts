import { route } from '@/lib/api';
import { settleDueJobs, workerFeed } from '@/lib/jobs';
export const GET = route(async ({ user }) => {
  await settleDueJobs();
  return workerFeed(user);
}, 'WORKER');
