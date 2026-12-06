import { z } from 'zod';
import { body, errorResponse, json } from '@/lib/api';
import { resolveDispute } from '@/lib/jobs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { decision } = z.object({ decision: z.enum(['PAY', 'REFUND']) }).parse(await body(req));
    await resolveDispute((await ctx.params).id, decision);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
