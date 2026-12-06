import { errorResponse, json } from '@/lib/api';
import { seedDemo } from '@/db/seed';
import { clearSession } from '@/lib/session';

export async function POST() {
  try {
    const lines: string[] = [];
    await seedDemo((m) => lines.push(m));
    await clearSession();
    return json({ ok: true, log: lines });
  } catch (e) {
    return errorResponse(e);
  }
}
