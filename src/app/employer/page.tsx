'use client';
import { useState } from 'react';
import { useApi, useConfig, mad } from '@/lib/client';
import { Btn, Icon } from '@/components/ui';
import { useEmp } from '@/components/employer/shell';

// Employer home: launch offer, "needs action", quick re-hire, 12-service grid (InDrive-style).
export default function EmployerHome() {
  const { t, lang } = useEmp();
  const { data: cfg } = useConfig();
  const { data: jobs } = useApi<any[]>('/api/employer/jobs');
  const [banner, setBanner] = useState(true);
  const needs = (jobs || []).filter((j) => j.action);
  const rehire = (jobs || []).filter((j) => j.status === 'PAID').slice(0, 2);
  const post = (cat: string, workers = 1, wage?: number) => (window.location.href = `/employer/post?cat=${cat}&workers=${workers}${wage ? `&wage=${wage}` : ''}`);

  return (
    <section className="p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-lg">
      {banner && cfg?.launchOffer !== 'none' && (
        <div className="rounded-lg bg-light-secondary-container text-light-on-secondary-container p-gutter-md flex items-center justify-between gap-gutter-sm border border-light-outline-variant">
          <div className="flex items-center gap-gutter-sm">
            <Icon name="celebration" className="text-headline-md shrink-0" />
            <div className="flex flex-col"><span className="font-label text-label-lg">{t('home.launch_title')}</span><span className="font-body text-label-sm">{t('home.launch_sub')}</span></div>
          </div>
          <button type="button" onClick={() => setBanner(false)} className="w-8 h-8 rounded-full flex items-center justify-center"><Icon name="close" className="text-title-md" /></button>
        </div>
      )}

      <Btn onClick={() => post('electrician')} className="w-full lg:hidden"><Icon name="add_circle" className="text-headline-md" />{t('home.new_job_cta')}</Btn>

      <div className="grid gap-gutter-lg lg:grid-cols-2 items-start">
      <div className="flex flex-col gap-gutter-lg">
      <div className={`rounded-lg p-gutter-md flex flex-col gap-gutter-sm ${needs.length ? 'bg-light-error-container/60 border border-light-error/30' : 'bg-light-surface-container-low border border-light-outline-variant'}`}>
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-gutter-xs ${needs.length ? 'text-light-on-error-container' : 'text-light-on-surface-variant'}`}><Icon name="notification_important" className="text-title-md" /><span className="font-headline text-label-lg">{t('home.needs_action')}</span></div>
          <span className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm tabular-nums ${needs.length ? 'bg-light-error text-light-on-error' : 'bg-light-surface-container text-light-on-surface-variant'}`}>{needs.length}</span>
        </div>
        {!jobs && <span className="font-body text-label-sm">{t('common.loading')}</span>}
        {jobs && !needs.length && <span className="font-body text-label-sm text-light-on-surface-variant">{t('home.empty_action')}</span>}
        {needs.map((j) => (
          <a key={j.id} href={`/employer/jobs/${j.id}`} className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <span className="font-title text-title-md">{lang === 'ar' ? j.titleAr : j.titleFr}</span>
              <span className="font-label text-label-sm text-light-error">{j.action[lang]}</span>
            </div>
            <Icon name={lang === 'ar' ? 'chevron_left' : 'chevron_right'} className="text-light-primary" />
          </a>
        ))}
      </div>

      {rehire.length > 0 && (
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between"><h2 className="font-headline text-title-md">{t('home.rehire_title')}</h2><span className="font-label text-label-sm text-light-primary">{t('home.rehire_time')}</span></div>
          {rehire.map((j) => (
            <button key={j.id} type="button" onClick={() => post(j.category, j.workersNeeded, j.wagePerDay)} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm text-start">
              <div className="flex items-center gap-gutter-sm">
                <Icon name="replay" className="text-title-md text-light-primary" />
                <div className="flex flex-col"><span className="font-label text-label-lg">{lang === 'ar' ? j.titleAr : j.titleFr}</span><span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">{j.workersNeeded} · {j.wagePerDay} MAD</span></div>
              </div>
              <span className="px-gutter-sm py-0.5 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">{lang === 'ar' ? 'عاود' : 'Relancer'}</span>
            </button>
          ))}
        </div>
      )}

      </div>

      <div className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-title-md">{t('home.services_title')}</h2>
        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-gutter-sm items-stretch">
          {cfg?.services.map((s) => (
            <button key={s.id} type="button" onClick={() => post(s.id)} className="h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs text-center hover:bg-light-surface-container-low">
              <Icon name={s.icon} className="text-headline-lg text-light-primary" />
              <span className="font-label text-label-sm">{lang === 'ar' ? s.ar : s.fr}</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{mad(s.wage)} MAD</span>
            </button>
          ))}
        </div>
      </div>
      </div>
    </section>
  );
}
