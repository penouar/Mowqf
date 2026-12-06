import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { CihError } from './cih/client';
import { currentUser } from './session';
import type { User } from '@/db';

export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler: auth (+ optional role), and uniform JSON errors (incl. CIH errors). */
export function route<C = any>(handler: (ctx: { req: Request; user: User; params: any }) => Promise<unknown>, role?: 'WORKER' | 'EMPLOYER') {
  return async (req: Request, context: C) => {
    try {
      const user = await currentUser();
      if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Not logged in');
      if (role && user.role !== role) throw new AppError(403, 'FORBIDDEN', `Only ${role} accounts can do this`);
      const params = (context as any)?.params ? await (context as any).params : {};
      const out = await handler({ req, user, params });
      return out instanceof Response ? out : json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof AppError) return json({ error: { code: e.code, message: e.message } }, e.status);
  if (e instanceof CihError) return json({ error: { code: e.code, message: `CIH: ${e.message}`, service: e.service } }, 502);
  if (e instanceof ZodError) return json({ error: { code: 'VALIDATION_ERROR', message: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') } }, 422);
  console.error(e);
  return json({ error: { code: 'INTERNAL_ERROR', message: (e as Error)?.message || 'Internal error' } }, 500);
}

export async function body<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}
