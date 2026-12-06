import { body, route } from '@/lib/api';
import { nextKybStep, depositBaas } from '@/lib/onboarding';
import { getSetting } from '@/lib/settings';

export const GET = route(async ({ user }) => ({ step: user.kybStep, state: JSON.parse((await getSetting(`kyb.${user.id}`)) || '{}') }), 'EMPLOYER');

export const POST = route(async ({ req, user }) => {
  const b: any = await body(req);
  const r = await nextKybStep(user, b);
  // Demo: a new Pro account receives a sandbox deposit so it can fund jobs right away.
  if (r.done && r.state.accountId && !b.noDeposit) await depositBaas(r.state.accountId, 50000);
  return r;
}, 'EMPLOYER');
