import { handleMock } from '@/lib/cih/mock';

// The stateful CIH mock, exposed over HTTP at the documented paths, e.g.
// POST /api/mock-cih/gateway/external/wallets/1.0/wallet/balance?contractid=...
// so it can be called from Postman/curl during the pitch.
async function handler(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const url = new URL(req.url);
  let b: any = {};
  if (req.method !== 'GET') { try { b = await req.json(); } catch { b = {}; } }
  const res = await handleMock({ method: req.method, path: '/' + path.join('/'), query: Object.fromEntries(url.searchParams), body: b, headers: Object.fromEntries(req.headers) });
  return Response.json(res.body, { status: res.status });
}
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
