import { route } from '@/lib/api';
import { cancelPreview, employerJobView, settleDueJobs } from '@/lib/jobs';

export const GET = route(async ({ user, params }) => {
  await settleDueJobs();
  const view = await employerJobView(user, params.id);
  let cancel = null;
  try { cancel = await cancelPreview(user, params.id); } catch { /* not cancellable */ }
  return { ...view, cancel };
}, 'EMPLOYER');
