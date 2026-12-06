'use client';
import { useEffect, useRef, useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Icon, Sheet, SpeakBtn, toast } from '@/components/ui';
import { serviceAr, useWorker } from '@/components/worker/shell';

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  return <span dir="ltr" className="font-mono">{[Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':')}</span>;
}

/** QR scanner: uses the phone camera (BarcodeDetector) when available, otherwise the code is typed. */
function ScanSheet({ open, onClose, onCode }: { open: boolean; onClose: () => void; onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [manual, setManual] = useState('');
  const [camOk, setCamOk] = useState<boolean | null>(null);
  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: any;
    const BD = (window as any).BarcodeDetector;
    if (!BD || !navigator.mediaDevices?.getUserMedia) { setCamOk(false); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((s) => {
      stream = s;
      setCamOk(true);
      if (video.current) { video.current.srcObject = s; video.current.play(); }
      const det = new BD({ formats: ['qr_code'] });
      timer = setInterval(async () => {
        if (!video.current) return;
        const codes = await det.detect(video.current).catch(() => []);
        const raw = codes[0]?.rawValue as string | undefined;
        if (raw) { clearInterval(timer); onCode(raw.split(':').pop() || raw); }
      }, 400);
    }).catch(() => setCamOk(false));
    return () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [open, onCode]);
  return (
    <Sheet open={open} onClose={onClose} title="سكاني كود الحضور">
      {camOk !== false && <video ref={video} playsInline muted className="w-full rounded-md bg-black aspect-square object-cover" />}
      {camOk === false && <p className="font-body text-label-sm text-light-on-surface-variant">الكاميرا ما خدامش هنا. كتب الكود اللي باين فتيليفون المشغل:</p>}
      <div className="flex gap-gutter-sm">
        <input dir="ltr" value={manual} onChange={(e) => setManual(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" className="flex-1 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-headline-md text-center tracking-[0.3em] py-gutter-sm" />
        <Btn onClick={() => onCode(manual)} disabled={manual.length < 6}>✓</Btn>
      </div>
    </Sheet>
  );
}

const STEP_STYLE = { done: 'text-light-primary', current: 'text-light-secondary font-bold', todo: 'text-light-on-surface-variant' };

export default function MyJobs() {
  const { services } = useWorker();
  const { data, mutate } = useApi<any[]>('/api/worker/my-jobs', 2500);
  const [scanFor, setScanFor] = useState<string | null>(null);
  const [disputeFor, setDisputeFor] = useState<string | null>(null);
  const [dReason, setDReason] = useState('not_paid');
  const [busy, setBusy] = useState<string | null>(null);

  const checkin = async (jobId: string, method: 'GPS' | 'QR', code?: string) => {
    setBusy(jobId);
    const send = async (lat?: number, lng?: number) => {
      try {
        const r = await api(`/api/worker/jobs/${jobId}/checkin`, { body: { method, code, lat, lng } });
        toast(`✅ تسجّل الحضور${r.distanceKm != null ? ` (${r.distanceKm} كلم من نقطة التجمع)` : ''}`);
        setScanFor(null);
        await mutate();
      } catch (e: any) {
        toast(e.message === 'Wrong check-in code' ? 'الكود غالط، عاود' : e.message, 'error');
      } finally {
        setBusy(null);
      }
    };
    if (method === 'GPS' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((p) => send(p.coords.latitude, p.coords.longitude), () => send(), { timeout: 6000 });
    } else send();
  };

  if (!data) return <p className="font-body text-light-on-surface-variant">كيتحمّل…</p>;
  return (
    <>
      <h1 className="font-headline text-headline-md">خدماتي</h1>
      {!data.length && (
        <div className="rounded-lg bg-light-surface-container-low p-gutter-xl flex flex-col items-center gap-gutter-sm text-center">
          <Icon name="assignment" className="text-display-lg text-light-on-surface-variant" />
          <p className="font-headline text-title-md">مازال ما تقدمتي لحتى خدمة</p>
          <Btn onClick={() => (window.location.href = '/worker')}>شوف الخدمات</Btn>
        </div>
      )}
      <div className="grid gap-gutter-md lg:grid-cols-2 items-start">
      {data.map((j) => {
        const s = serviceAr(services, j.category);
        const my = j.my;
        const accepted = ['CONFIRMED', 'CHECKED_IN', 'DONE', 'PAID', 'DISPUTED'].includes(my.status) && !(my.isBackup && !my.calledIn);
        const locked = !['OPEN', 'CANCELLED'].includes(j.status);
        const total = j.wagePerDay * j.days;
        const steps = [
          { t: '1. تقدمتي للخدمة', done: true },
          { t: my.isBackup && !my.calledIn ? '2. نتا احتياط (20 درهم مضمونين)' : '2. تقبلتي من المشغل', done: accepted || my.isBackup },
          { t: `🔒 3. الفلوس محجوزة عند CIH (${mad(total)} درهم)`, done: locked && (accepted || my.isBackup) },
          { t: `4. وصلت لمكان العمل (GPS / QR)${my.checkedInAt ? ` · ${new Date(my.checkedInAt).toLocaleTimeString('fr-MA', { hour: '2-digit', minute: '2-digit' })}` : ''}`, done: !!my.checkedInAt },
          { t: '5. ساليت الخدمة', done: ['DONE', 'PAID'].includes(my.status) },
          { t: '6. تخلصتي فـ CIH', done: my.status === 'PAID' },
        ];
        const currentIdx = steps.findIndex((x) => !x.done);
        const statusPill = j.status === 'CANCELLED' ? 'تلغات' : my.status === 'PAID' ? '✓ تخلصتي' : my.status === 'APPLIED' ? 'كتسنى التأكيد' : locked ? '🔒 محجوز CIH' : 'مقبول';
        const speakText = my.status === 'APPLIED' ? `تقدمتي لخدمة ${s.ar}. كتسنى المشغل يأكد.` : locked ? `الفلوس ديالك محجوزة عند سي إي إتش. ${mad(total)} درهم. ملي توصل، ورك على وصلت.` : `تقبلتي فخدمة ${s.ar}.`;
        return (
          <section key={j.id} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <Icon name={s.icon} className="text-headline-lg text-light-primary shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-title text-title-md">{s.ar} — {j.district}</h2>
                  <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">{j.startDate} · {j.wagePerDay} درهم/نهار · {j.days} {j.days > 1 ? 'أيام' : 'نهار'}</p>
                </div>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <span className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${locked ? 'bg-light-surface-variant text-light-primary' : 'bg-light-surface-container text-light-on-surface-variant'}`}>{statusPill}</span>
                <SpeakBtn text={speakText} />
              </div>
            </div>

            {j.status !== 'CANCELLED' && (
              <ol className="flex flex-col gap-gutter-xs text-label-lg font-label border-t border-light-outline-variant pt-gutter-sm">
                {steps.map((x, i) => <li key={i} className={x.done ? STEP_STYLE.done : i === currentIdx ? STEP_STYLE.current : STEP_STYLE.todo}>{x.done ? '✓' : i === currentIdx ? '●' : '○'} {x.t}</li>)}
              </ol>
            )}
            {j.status === 'CANCELLED' && <p className="rounded-md bg-light-surface-container-low p-gutter-md font-label text-label-lg">تلغات الخدمة{my.paidAmount > 0 ? ` · خديتي تعويض ${mad(my.paidAmount, 2)} درهم ف CIH ✓` : ''}</p>}

            {my.status === 'APPLIED' && j.status === 'OPEN' && (
              <button type="button" onClick={async () => { await api(`/api/worker/jobs/${j.id}`, { method: 'DELETE' }); await mutate(); }} className="font-label text-label-sm text-light-on-surface-variant underline self-start">سحب الطلب</button>
            )}

            {my.status === 'CONFIRMED' && ['FUNDED', 'IN_PROGRESS'].includes(j.status) && (
              <div className="grid grid-cols-2 gap-gutter-sm">
                <Btn size="lg" loading={busy === j.id} onClick={() => checkin(j.id, 'GPS')}>وصلت ✅</Btn>
                <Btn size="lg" variant="outline" onClick={() => setScanFor(j.id)}><Icon name="qr_code_scanner" />سكان QR</Btn>
              </div>
            )}
            {my.status === 'CHECKED_IN' && (
              <div className="rounded-md bg-light-surface-variant text-light-primary p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-headline text-title-md">✅ خدام دابا · مؤمّن</span>
                <span className="font-body text-label-sm">ملي تسالي، المشغل كيأكد والفلوس كتخرج ليك.</span>
              </div>
            )}
            {my.status === 'DONE' && j.status === 'AWAITING_RELEASE' && j.releaseAt && (
              <div className="rounded-md bg-light-primary-container text-light-on-primary-container p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-headline text-title-md">✅ الخدمة سالات · الخلصة جاية</span>
                <p className="font-body text-label-sm tabular-nums">الفلوس كتوصل فـ <Countdown to={j.releaseAt} /> إلى ما كان حتى مشكل.</p>
              </div>
            )}
            {my.status === 'DISPUTED' && <p className="rounded-md bg-light-error-container text-light-on-error-container p-gutter-md font-label text-label-lg">⚠️ المشغل بلّغ على مشكل. الخبير ديال موقف غادي يتصل بيك. الفلوس باقا محجوزة.</p>}
            {my.status === 'PAID' && (
              <a href="/worker/money" className="rounded-md bg-light-primary text-light-on-primary p-gutter-md flex items-center justify-between font-headline text-title-md"><span>+{mad(my.paidAmount)} درهم ف CIH ✓</span><Icon name="chevron_left" /></a>
            )}
            {locked && !['PAID', 'CANCELLED'].includes(j.status) && (
              <Btn variant="danger-soft" className="w-full" onClick={() => setDisputeFor(j.id)}>⚠️ بلّغ على مشكل</Btn>
            )}
            {j.employer.phone && my.status !== 'PAID' && <a href={`tel:+${j.employer.phone}`} className="font-label text-label-sm text-light-secondary flex items-center gap-gutter-xs"><Icon name="call" />عيط للمشغل ({j.employer.name})</a>}
          </section>
        );
      })}
      </div>

      <ScanSheet open={!!scanFor} onClose={() => setScanFor(null)} onCode={(code) => scanFor && checkin(scanFor, 'QR', code)} />
      <Sheet open={!!disputeFor} onClose={() => setDisputeFor(null)} title="⚠️ بلّغ على مشكل" tone="error">
        <p className="font-mono text-mono-sm bg-light-surface-container-low p-gutter-sm rounded-md">طوارئ المغرب: الشرطة 19 · الدرك 177 · الوقاية المدنية 15</p>
        {[{ id: 'not_paid', t: 'ما تخلصتش', i: 'money_off' }, { id: 'changed', t: 'المشغل بدّل الخدمة', i: 'swap_horiz' }, { id: 'safety', t: 'مشكل فالسلامة', i: 'health_and_safety' }].map((r) => (
          <button key={r.id} type="button" onClick={() => setDReason(r.id)} className={`p-gutter-md rounded-md border-2 flex items-center gap-gutter-md font-headline text-title-md ${dReason === r.id ? 'border-light-error bg-light-error-container' : 'border-light-outline-variant'}`}><Icon name={r.i} className="text-headline-md" />{r.t}</button>
        ))}
        <Btn className="w-full" onClick={async () => {
          try {
            await api(`/api/worker/jobs/${disputeFor}/dispute`, { body: { reason: dReason, note: '' } });
            toast('✓ توصلنا بالبلاغ. غادي نتصلو بيك');
            setDisputeFor(null);
          } catch (e: any) { toast(e.message, 'error'); }
        }}>إرسال البلاغ</Btn>
      </Sheet>
    </>
  );
}
