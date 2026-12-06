'use client';
import { use, useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Icon, MapSvg, SpeakBtn, toast } from '@/components/ui';
import { jobSpeech, serviceAr, useWorker } from '@/components/worker/shell';

export default function WorkerJobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { services } = useWorker();
  const { data: j, mutate } = useApi<any>(`/api/worker/jobs/${id}`, 3000);
  const [busy, setBusy] = useState(false);
  if (!j) return <p className="font-body text-light-on-surface-variant">كيتحمّل…</p>;
  const s = serviceAr(services, j.category);
  const total = j.wagePerDay * j.days;
  const applied = !!j.my;
  const apply = async () => {
    setBusy(true);
    try {
      await api(`/api/worker/jobs/${id}`, { body: {} });
      await mutate();
      toast('✓ تقدمتي للخدمة. المشغل غادي يأكد');
      setTimeout(() => (window.location.href = '/worker/my-jobs'), 900);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const speakAll = `${jobSpeech(j, services)} ${j.card.summary}. ${j.card.requirements.join('، ')}. الخدمة كتسالى ملي: ${j.card.doneMeans}`;
  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-gutter-md">
      <a href="/worker" className="self-start inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container font-label text-label-sm"><Icon name="arrow_forward" className="text-body-md" />رجوع للخدمات</a>
      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <p className="font-display text-display-lg text-light-primary tabular-nums">{j.wagePerDay} درهم</p>
          <SpeakBtn text={speakAll} size="lg" />
        </div>
        <span className="self-start px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">🔒 الخلصة مضمونة عند CIH</span>
        <p className="font-label text-label-lg tabular-nums">{s.ar} — {j.district} · {j.days} {j.days > 1 ? 'أيام' : 'نهار'} (المجموع {mad(total)} درهم)</p>
        <ul className="flex flex-col gap-gutter-sm text-body-md border-t border-light-outline-variant pt-gutter-sm">
          <li className="flex items-start gap-gutter-sm"><Icon name="description" className="text-light-primary" /><span>{j.card.summary}</span></li>
          <li className="flex items-center gap-gutter-sm"><Icon name="schedule" className="text-light-primary" /><span>{j.startDate} · {j.startTime} · {j.hours} ساعات</span></li>
          {j.card.requirements.map((r: string) => <li key={r} className="flex items-center gap-gutter-sm"><Icon name="check_circle" className="text-light-primary" /><span>{r}</span></li>)}
          {j.card.doneMeans && <li className="flex items-start gap-gutter-sm"><Icon name="task_alt" className="text-light-primary" /><span>الخدمة كتسالى ملي: {j.card.doneMeans}</span></li>}
          <li className="flex items-center gap-gutter-sm"><Icon name="shield" className="text-light-secondary" /><span>إلى لغى المشغل من بعد ما وصلتي، كتخلص 50% من النهار</span></li>
          <li className="flex items-center gap-gutter-sm"><Icon name="person" className="text-light-secondary" /><span>{j.employer.name}{j.employer.rating ? ` · ⭐ ${j.employer.rating}` : ''}{j.employer.verified ? ' · موثّق ✓' : ''}</span></li>
        </ul>
      </section>
      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
        <MapSvg work={{ lat: j.workLat, lng: j.workLng }} pickup={{ lat: j.pickupLat, lng: j.pickupLng }} labels={{ work: 'مكان الخدمة', pickup: 'نقطة التجمع' }} heightClass="h-36" />
        <p className="font-body text-label-sm text-light-on-surface-variant">التجمع: {j.pickupLabel} على {j.startTime} · {j.distanceKm} كلم منك</p>
      </section>
      {applied ? (
        <Btn size="lg" variant="tonal" className="w-full" onClick={() => (window.location.href = '/worker/my-jobs')}>✓ تقدمتي · شوف خدماتي</Btn>
      ) : (
        <Btn size="lg" className="w-full" loading={busy} disabled={j.status !== 'OPEN'} onClick={apply}>بغيت هاد الخدمة ✓</Btn>
      )}
    </div>
  );
}
