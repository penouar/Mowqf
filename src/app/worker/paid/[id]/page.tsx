'use client';
import { use, useEffect, useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Icon, SpeakBtn, PoweredByCih } from '@/components/ui';
import { speak } from '@/lib/speech';

// The big moment: wage received in the worker's CIH wallet, with voice.
export default function Paid({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: j } = useApi<any>(`/api/worker/jobs/${id}`, 0);
  const [rated, setRated] = useState<number | null>(null);
  const amount = j?.my?.paidAmount ?? 0;
  const text = `تخلصتي! ${mad(amount)} درهم دخلات لحساب سي إي إتش ديالك. مية فالمية من الأجرة، بلا حتى رسوم.`;
  useEffect(() => { if (amount) setTimeout(() => speak(text, 'paid'), 400); }, [amount]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!j) return null;
  const rate = async (stars: number) => {
    setRated(stars);
    await api(`/api/worker/jobs/${id}/rate`, { body: { stars } }).catch(() => {});
  };
  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center gap-gutter-lg">
      <section className="w-full rounded-xl bg-light-primary text-light-on-primary p-gutter-xl flex flex-col items-center gap-gutter-md">
        <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-light-surface-container-lowest text-light-primary animate-pop"><Icon name="check_circle" className="text-display-lg" fill /></span>
        <p className="font-display text-display-lg tabular-nums">+{mad(amount)} درهم</p>
        <h2 className="font-headline text-headline-md">تخلصتي! الفلوس دخلات لحساب CIH ديالك</h2>
        <p className="font-label text-label-lg">100% من أجرك · 0 درهم رسوم</p>
        {j.my?.paidRef && <span className="font-mono text-mono-sm opacity-80" dir="ltr">CIH REF {j.my.paidRef}</span>}
        <PoweredByCih size="md" label="خلصة مضمونة مع" />
        <SpeakBtn text={text} audioKey="paid" size="lg" className="bg-light-surface-container-lowest" />
      </section>
      <section className="w-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h3 className="font-headline text-title-md">كيفاش كانت الخدمة مع {j.employer.name}؟</h3>
        <div className="grid grid-cols-3 gap-gutter-sm">
          {[{ s: 1, e: '😞' }, { s: 3, e: '😐' }, { s: 5, e: '😀' }].map((f) => (
            <button key={f.s} type="button" onClick={() => rate(f.s)} className={`min-h-[64px] rounded-lg font-headline text-headline-md ${rated === f.s ? 'bg-light-surface-variant border-2 border-light-primary' : 'bg-light-surface-container-low border border-light-outline-variant'}`}>{f.e}</button>
          ))}
        </div>
        {rated && <p className="font-label text-label-sm text-light-primary">شكرا! ✓</p>}
        <Btn size="lg" className="w-full" onClick={() => (window.location.href = '/worker/money')}>شوف فلوسي فـ CIH</Btn>
      </section>
    </div>
  );
}
