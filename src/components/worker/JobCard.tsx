'use client';
import { Icon, SpeakBtn } from '@/components/ui';
import { jobSpeech, serviceAr } from './shell';

const dayLabel = (d: string) => {
  const today = new Date().toISOString().slice(0, 10);
  const tm = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  return d === today ? 'اليوم' : d === tm ? 'غدا' : d.slice(5).split('-').reverse().join('/');
};

export function WorkerJobCard({ j, services, onOpen }: { j: any; services: any[]; onOpen: () => void }) {
  const s = serviceAr(services, j.category);
  return (
    <article className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md animate-rise">
      <header className="flex items-start justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md min-w-0">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-light-surface-container-low text-light-primary shrink-0"><Icon name={s.icon} className="text-headline-lg" /></span>
          <div className="min-w-0">
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <h2 className="font-title text-title-md">{s.ar} — {j.district}</h2>
              {j.privateInvite && <span className="px-gutter-xs py-0.5 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">دعوة خاصة</span>}
            </div>
            <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">{j.distanceKm} كلم · {dayLabel(j.startDate)} {j.startTime}{j.workersNeeded > 1 ? ` · ${j.workersNeeded} خدام` : ''}{j.transport ? ' · النقل موفّر' : ''}</p>
          </div>
        </div>
        <SpeakBtn text={jobSpeech(j, services)} />
      </header>
      <div className="flex items-center justify-between">
        <p className="font-display text-display-lg text-light-primary tabular-nums">{j.wagePerDay} درهم</p>
        <span className="font-label text-label-lg text-light-on-surface-variant tabular-nums">لليوم · {j.days} {j.days > 1 ? 'أيام' : 'نهار'}</span>
      </div>
      <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
        <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm shrink-0"><Icon name="lock" className="text-body-md" />الخلصة مضمونة</span>
        {j.myStatus ? (
          <span className="font-label text-label-sm text-light-secondary">✓ تقدمتي</span>
        ) : (
          <button type="button" onClick={onOpen} className="px-gutter-lg py-gutter-sm rounded-md bg-light-surface-variant text-light-primary border border-light-primary font-label text-label-lg shrink-0">شوف التفاصيل</button>
        )}
      </footer>
      {j.employer && <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums -mt-gutter-sm">{j.employer.rating ? `⭐ ${j.employer.rating} · ` : ''}{j.employer.name}{j.employer.verified ? ' ✓' : ''}</span>}
    </article>
  );
}
