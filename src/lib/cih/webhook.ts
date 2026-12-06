import crypto from 'crypto';

// BaaS 7.3 signature check.
export function verifySignature(rawBody: string, header: string, secret: string, toleranceSec = 300) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  const t = Number(parts.t);
  if (!t || (toleranceSec > 0 && Math.abs(Date.now() / 1000 - t) > toleranceSec)) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  const received = parts.v1 || '';
  return received.length === expected.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(received));
}

