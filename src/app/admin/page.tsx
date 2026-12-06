'use client';
import { useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Icon, Toaster, toast } from '@/components/ui';

// Demo back-office: live CIH call log (proof of integration), escrow balance, dispute resolution, reset.
export default function Admin() {
  const { data, mutate } = useApi<any>('/api/admin', 2500);
  const [resetting, setResetting] = useState(false);
  return (
    <main className="min-h-screen max-w-3xl mx-auto p-gutter-lg flex flex-col gap-gutter-lg" dir="ltr">
      <Toaster />
      <header className="flex items-center justify-between gap-gutter-sm flex-wrap">
        <div>
          <h1 className="font-headline text-headline-lg">Mowqf · CIH integration console</h1>
          <p className="font-mono text-mono-sm text-light-secondary">mode: {data?.mode ?? '…'} · every call below was made by the app to the CIH layer</p>
        </div>
        <div className="flex gap-gutter-sm">
          <a href="/" className="px-gutter-md py-gutter-sm rounded-md bg-light-surface-container font-label text-label-sm">← App</a>
          <Btn size="sm" variant="danger-soft" loading={resetting} onClick={async () => { if (!confirm('Reset all demo data?')) return; setResetting(true); try { await api('/api/admin/reset', { body: {} }); toast('Demo data reset'); mutate(); } catch (e: any) { toast(e.message, 'error'); } finally { setResetting(false); } }}>Reset demo</Btn>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-gutter-sm">
        <div className="rounded-lg bg-light-primary text-light-on-primary p-gutter-lg">
          <p className="font-label text-label-sm opacity-80">Mowqf escrow wallet (CIH merchant)</p>
          <p className="font-display text-display-lg-mobile tabular-nums">{data?.escrowBalance != null ? `${mad(data.escrowBalance, 2)} MAD` : '—'}</p>
        </div>
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg">
          <p className="font-label text-label-sm text-light-on-surface-variant">CIH calls logged</p>
          <p className="font-display text-display-lg-mobile tabular-nums">{data?.logs.length ?? 0}</p>
        </div>
      </section>

      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-title-md">Open disputes (support decision)</h2>
        {!data?.disputes.length && <p className="font-body text-body-md text-light-on-surface-variant">None.</p>}
        {data?.disputes.map((d: any) => (
          <div key={d.id} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col"><span className="font-label text-label-lg">{d.job.titleFr} · {d.reason}</span><span className="font-body text-label-sm text-light-on-surface-variant">by {d.openedBy} · {d.note || '—'}</span></div>
            <div className="flex gap-gutter-xs">
              <Btn size="sm" onClick={async () => { await api(`/api/admin/disputes/${d.id}`, { body: { decision: 'PAY' } }); mutate(); }}>Pay worker</Btn>
              <Btn size="sm" variant="outline" onClick={async () => { await api(`/api/admin/disputes/${d.id}`, { body: { decision: 'REFUND' } }); mutate(); }}>Refund employer</Btn>
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-title-md">CIH API call log (latest first)</h2>
        {data?.logs.map((l: any) => (
          <details key={l.id} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-sm font-mono text-mono-sm">
            <summary className="cursor-pointer flex flex-wrap gap-x-3 items-center">
              <span className={l.status < 400 ? 'text-light-primary' : 'text-light-error'}>{l.status}</span>
              <span className="font-bold">{l.service}</span>
              <span className="text-light-on-surface-variant">{l.method} {l.path}</span>
              <span className="text-light-on-surface-variant ml-auto">{new Date(l.createdAt).toLocaleTimeString()}</span>
            </summary>
            <div className="grid md:grid-cols-2 gap-gutter-sm mt-gutter-xs">
              <pre className="whitespace-pre-wrap break-all bg-light-surface-container-low p-gutter-sm rounded"><b>request</b>{'\n'}{JSON.stringify(JSON.parse(l.request), null, 1)}</pre>
              <pre className="whitespace-pre-wrap break-all bg-light-surface-container-low p-gutter-sm rounded"><b>response</b>{'\n'}{JSON.stringify(JSON.parse(l.response), null, 1)}</pre>
            </div>
          </details>
        ))}
        <p className="font-body text-label-sm text-light-on-surface-variant flex items-center gap-1"><Icon name="info" className="text-body-md" />The same mock is reachable over HTTP at /api/mock-cih/gateway/external/... for Postman.</p>
      </section>
    </main>
  );
}
