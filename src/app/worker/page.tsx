'use client';
import { useState } from 'react';
import { useApi } from '@/lib/client';
import { WorkerJobCard } from '@/components/worker/JobCard';
import { useWorker } from '@/components/worker/shell';
import { Icon } from '@/components/ui';

const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'today', label: 'اليوم وغدا' },
  { id: 'near', label: 'قريب ليا' },
  { id: 'skills', label: 'مهاراتي' },
];

export default function Feed() {
  const { services, me } = useWorker();
  const { data } = useApi<any[]>('/api/worker/feed', 3000);
  const [f, setF] = useState('all');
  const [available, setAvailable] = useState(true);
  const soon = [new Date().toISOString().slice(0, 10), new Date(Date.now() + 864e5).toISOString().slice(0, 10)];
  const list = (data || []).filter((j) => (f === 'today' ? soon.includes(j.startDate) : f === 'near' ? j.distanceKm <= 10 : f === 'skills' ? j.matchesSkills : true));
  return (
    <>
      <div className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md">خدمات قريبة ليك</h1>
          <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">{me?.city || 'الدار البيضاء'} · ضمن 50 كلم</p>
        </div>
        <button type="button" onClick={() => setAvailable(!available)} className={`px-gutter-md py-gutter-xs rounded-full border font-label text-label-sm ${available ? 'bg-light-surface-variant text-light-primary border-light-primary' : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant'}`}>
          {available ? 'متاح اليوم ✓' : 'ماشي متاح'}
        </button>
      </div>
      <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
        {FILTERS.map((x) => (
          <button key={x.id} type="button" onClick={() => setF(x.id)} className={`px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border font-label text-label-sm shrink-0 ${f === x.id ? 'border-light-primary text-light-primary' : 'border-light-outline-variant'}`}>{x.label}</button>
        ))}
      </div>
      {!data && <p className="font-body text-light-on-surface-variant">كيتحمّل…</p>}
      {data && !list.length && (
        <div className="rounded-lg bg-light-surface-container-low p-gutter-xl flex flex-col items-center gap-gutter-sm text-center">
          <Icon name="search_off" className="text-display-lg text-light-on-surface-variant" />
          <p className="font-headline text-title-md">ما كاين حتى خدمة دابا</p>
          <p className="font-body text-label-sm text-light-on-surface-variant">غادي نعلموك ملي تبان خدمة جديدة</p>
        </div>
      )}
      <div className="grid gap-gutter-md md:grid-cols-2 items-start">
        {list.map((j) => <WorkerJobCard key={j.id} j={j} services={services} onOpen={() => (window.location.href = `/worker/jobs/${j.id}`)} />)}
      </div>
    </>
  );
}
