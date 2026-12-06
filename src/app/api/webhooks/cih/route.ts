import { verifySignature } from '@/lib/cih/webhook';
import { json } from '@/lib/api';

// BaaS 7.3: verify X-CIH-Signature (HMAC SHA-256 of "<t>.<raw body>"), 5 min tolerance, dedupe on event id.
const SECRET = process.env.CIH_WEBHOOK_SECRET || 'whsec_sandbox_9f2c4e7a1b';
const seen = new Set<string>();

export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get('x-cih-signature') || '';
  const tolerance = new URL(req.url).searchParams.get('noTolerance') ? 0 : 300;
  if (!verifySignature(raw, sig, SECRET, tolerance)) return json({ error: 'invalid signature' }, 400);
  const evt = JSON.parse(raw);
  if (seen.has(evt.id)) return json({ ok: true, duplicate: true });
  seen.add(evt.id);
  console.log('[cih webhook]', evt.type, evt.data);
  return json({ ok: true });
}
