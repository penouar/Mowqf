'use client';
import { useState } from 'react';
import { mad, useApi } from '@/lib/client';
import { Btn, Icon, Sheet, PoweredByCih } from '@/components/ui';
import { useEmp } from '@/components/employer/shell';

export default function Payments() {
  const { t, lang, me } = useEmp();
  const { data } = useApi<any>('/api/employer/payments', 5000);
  const [exp, setExp] = useState(false);
  const csv = () => {
    const rows = [['date', 'job', 'type', 'worker', 'amount_mad', 'cih_ref'], ...(data?.receipts || []).map((r: any) => [new Date(r.createdAt).toISOString(), r.job.titleFr, r.type, r.worker || '', r.amount, r.cihRef || ''])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mowqf_payroll_${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
  };
  return (
    <section className="w-full max-w-4xl mx-auto p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-md">{t('pay.title')}</h1>
        <Btn size="sm" variant="secondary" onClick={() => setExp(true)}><Icon name="download" className="text-body-md" />{t('pay.export_btn')}</Btn>
      </div>
      <div className="rounded-lg bg-light-primary text-light-on-primary p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-light-on-primary-container">{data?.account === 'pro' ? (lang === 'ar' ? 'حساب CIH Pro للشركات (BaaS)' : 'Compte CIH Pro Entreprise (BaaS)') : t('acc.wallet')}</span>
          <span className="font-mono text-mono-sm text-light-on-primary-container" dir="ltr">{me?.baasAccountId || '••••'}</span>
        </div>
        <span className="font-display text-display-lg-mobile tabular-nums">{data ? `${mad(data.balance, 2)} MAD` : '…'}</span>
        <PoweredByCih size="sm" label={lang === 'ar' ? 'مؤمّن عند' : 'Sécurisé par'} className="self-start" />
      </div>
      <div className="grid grid-cols-2 gap-gutter-sm">
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">{t('pay.month_paid')}</span>
          <span className="font-headline text-headline-md text-light-primary tabular-nums">{mad(data?.monthPaid, 2)} MAD</span>
        </div>
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">{t('pay.month_fees')}</span>
          <span className="font-headline text-headline-md text-light-secondary tabular-nums">{mad(data?.monthFees, 2)} MAD</span>
        </div>
      </div>
      <h2 className="font-title text-title-md">{t('pay.receipts_title')}</h2>
      {data && !data.receipts.length && <p className="font-body text-body-md text-light-on-surface-variant">{t('pay.empty')}</p>}
      <div className="grid gap-gutter-sm md:grid-cols-2">
      {data?.receipts.map((r: any) => (
        <a key={r.id} href={`/employer/jobs/${r.jobId}`} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md truncate">{t(`ledger.${r.type}`)}{r.worker ? ` · ${r.worker}` : ''}</span>
            <span className="font-body text-label-sm text-light-on-surface-variant truncate">{lang === 'ar' ? r.job.titleAr : r.job.titleFr}</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant truncate" dir="ltr">{new Date(r.createdAt).toLocaleDateString('fr-MA')}{r.cihRef ? ` · ${r.cihRef}` : ''}</span>
          </div>
          <span className={`font-headline text-title-md tabular-nums whitespace-nowrap ${r.type === 'FUND' ? 'text-light-primary' : ''}`}>{mad(r.amount, 2)}</span>
        </a>
      ))}
      </div>
      <Sheet open={exp} onClose={() => setExp(false)} title={lang === 'ar' ? 'تصدير كشف الأجور' : 'Export de paie'}>
        <div className="rounded-md bg-light-surface-container-low p-gutter-md font-mono text-mono-sm" dir="ltr">
          <div>EXPORT_OPERATIONS · {data?.receipts.length ?? 0} lines</div>
          <div className="text-light-primary mt-1">mowqf_payroll_{new Date().toISOString().slice(0, 7)}.csv</div>
          <div className="text-light-on-surface-variant mt-1">PDF via CreateRegulatoryReport (BaaS 4.6.2) · planned</div>
        </div>
        <Btn onClick={csv} className="w-full"><Icon name="download" />CSV</Btn>
      </Sheet>
    </section>
  );
}
