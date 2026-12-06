'use client';
import { useState } from 'react';
import { useApi, mad } from '@/lib/client';
import { Btn, Icon } from '@/components/ui';
import { StatusChip, useEmp } from '@/components/employer/shell';

const FILTERS = [
  { id: 'all', key: 'jobs.filter_all' },
  { id: 'action', key: 'jobs.filter_action' },
  { id: 'active', key: 'jobs.filter_active' },
  { id: 'past', key: 'jobs.filter_past' },
];

export default function EmployerJobs() {
  const { t, lang } = useEmp();
  const { data: jobs } = useApi<any[]>('/api/employer/jobs');
  const [filter, setFilter] = useState('all');
  const list = (jobs || []).filter((j) => {
    if (filter === 'action') return !!j.action;
    if (filter === 'active') return ['OPEN', 'FUNDED', 'IN_PROGRESS', 'AWAITING_RELEASE', 'DISPUTED'].includes(j.status);
    if (filter === 'past') return ['PAID', 'CANCELLED'].includes(j.status);
    return true;
  });
  return (
    <section className="p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h1 className="font-headline text-headline-md">{t('jobs.title')}</h1>
        <Btn size="sm" onClick={() => (window.location.href = '/employer/post?cat=electrician')}><Icon name="add" className="text-body-md" />{t('home.new_job_cta')}</Btn>
      </div>
      <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm shrink-0 ${filter === f.id ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container border border-light-outline-variant'}`}>{t(f.key)}</button>
        ))}
      </div>
      {jobs && !list.length && <p className="font-body text-body-md text-light-on-surface-variant py-gutter-lg text-center">{t('jobs.empty')}</p>}
      <div className="grid gap-gutter-md lg:grid-cols-2 items-start">
      {list.map((j) => (
        <a key={j.id} href={`/employer/jobs/${j.id}`} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm hover:bg-light-surface-container-low">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <Icon name={j.icon} className="text-headline-md text-light-primary shrink-0" />
              <h3 className="font-headline text-title-md truncate">{lang === 'ar' ? j.titleAr : j.titleFr}</h3>
            </div>
            <StatusChip status={j.status} />
          </div>
          <div className="flex items-center justify-between text-light-on-surface-variant">
            <span className="font-body text-body-md tabular-nums">{j.startDate} · {j.confirmed}/{j.workersNeeded} {t('common.workers')}{j.isBulk ? ' · 👥' : ''}</span>
            <span className="font-headline text-title-md text-light-primary tabular-nums">{mad(j.total)} MAD</span>
          </div>
          {j.action && <span className="font-label text-label-sm text-light-error">{j.action[lang]}</span>}
        </a>
      ))}
      </div>
    </section>
  );
}
