'use client';
// Post a job. One form for everyone: when workers >= BULK_THRESHOLD, bulk options appear in place.
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, mad, useConfig } from '@/lib/client';
import { quote } from '@/lib/fees';
import { legalFloor } from '@/lib/config';
import { Btn, Feedback, Icon, MapSvg, Sheet, Stepper, toast } from '@/components/ui';
import { useEmp } from '@/components/employer/shell';

const isoDay = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

function PostJob() {
  const { t, lang, me } = useEmp();
  const sp = useSearchParams();
  const { data: cfg } = useConfig();
  const [category, setCategory] = useState(sp.get('cat') || 'electrician');
  const svc = cfg?.services.find((s) => s.id === category);
  const [desc, setDesc] = useState('');
  const [listening, setListening] = useState(false);
  const [ai, setAi] = useState<{ missing: { id: string; ar: string; fr: string }[]; card: { summary: string; doneMeans: string }; source: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [chips, setChips] = useState<string[]>([]);
  const [doneMeans, setDoneMeans] = useState('');
  const [pinMode, setPinMode] = useState<'work' | 'pickup'>('work');
  const [work, setWork] = useState({ lat: 33.585, lng: -7.635 });
  const [pickup, setPickup] = useState({ lat: 33.589, lng: -7.64 });
  const [date, setDate] = useState(isoDay(1));
  const [hours, setHours] = useState(8);
  const [days, setDays] = useState(1);
  const [workers, setWorkers] = useState(Number(sp.get('workers') || 1));
  const [backup, setBackup] = useState(0);
  const [transport, setTransport] = useState(false);
  const [favFirst, setFavFirst] = useState(true);
  const [autoPick, setAutoPick] = useState(true);
  const [wage, setWage] = useState<number>(Number(sp.get('wage') || 0));
  const [catSheet, setCatSheet] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<string | null>(null);

  useEffect(() => {
    if (me?.lat) {
      setWork({ lat: me.lat, lng: me.lng });
      setPickup({ lat: +(me.lat + 0.004).toFixed(5), lng: +(me.lng - 0.006).toFixed(5) });
    }
  }, [me?.lat, me?.lng]);
  useEffect(() => { if (svc && !sp.get('wage')) setWage(svc.wage); }, [svc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const threshold = cfg?.bulkThreshold ?? 5;
  const q = useMemo(() => quote({ workers, days, wage, backup, transport }, threshold, cfg?.launchOffer ?? 'all'), [workers, days, wage, backup, transport, threshold, cfg?.launchOffer]);
  const floor = legalFloor(category, hours);
  const belowFloor = wage < floor;
  const minDays = q.isBulk ? 2 : 0; // 48h lead time for bulk
  useEffect(() => { if (q.isBulk && date < isoDay(2)) setDate(isoDay(3)); }, [q.isBulk]); // eslint-disable-line react-hooks/exhaustive-deps

  const voice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setDesc(lang === 'ar' ? 'بغيت معلم كهربائي يصلح طابلو الضو ويبدل البريزات فالصالون غدا الصباح.' : "Besoin d'un électricien pour réparer le tableau électrique et changer les prises demain matin.");
      return;
    }
    const r = new SR();
    r.lang = lang === 'ar' ? 'ar-MA' : 'fr-FR';
    r.interimResults = false;
    r.onresult = (e: any) => setDesc((d) => `${d} ${e.results[0][0].transcript}`.trim());
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  };

  const improve = async () => {
    setAiBusy(true);
    try {
      const r = await api('/api/ai/improve', { body: { category, description: desc, lang, hours, days, workers, wage } });
      setAi(r);
      setDoneMeans(r.card.doneMeans);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const publish = async () => {
    setPublishing(true);
    try {
      const r = await api('/api/employer/jobs', {
        body: {
          category, description: desc, lang, chips, doneMeans: doneMeans || undefined, aiSummary: ai?.source === 'ai' ? ai.card.summary : undefined,
          workLat: work.lat, workLng: work.lng, pickupLat: pickup.lat, pickupLng: pickup.lng,
          startDate: date, hours, days, workers, wage, backup, transport, favFirst, autoPick,
        },
      });
      setPublished(r.id);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const hoursOpt = cfg?.hours ?? [];
  const contractPreview = [ai?.card.summary || `${lang === 'ar' ? svc?.ar : svc?.fr}${desc ? ' · ' + desc : ''}`, ...(ai?.missing || []).filter((m) => chips.includes(m.id)).map((m) => m[lang]), doneMeans ? `✅ ${doneMeans}` : ''].filter(Boolean).join(' · ');

  return (
    <section className="w-full max-w-3xl mx-auto p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <a href="/employer" className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container font-label text-label-sm"><Icon name={lang === 'ar' ? 'arrow_forward' : 'arrow_back'} className="text-title-md" />{t('common.back')}</a>
        <h1 className="font-headline text-headline-md">{t('post.title')}</h1>
        <button type="button" onClick={() => setCatSheet(true)} className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">
          {svc && <Icon name={svc.icon} className="text-body-md" />}{lang === 'ar' ? svc?.ar : svc?.fr}<Icon name="expand_more" className="text-body-md" />
        </button>
      </div>

      {/* 1. Description + voice + AI */}
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <label className="font-title text-title-md">{t('post.desc_label')}</label>
          <button type="button" onClick={voice} className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm ${listening ? 'bg-light-error text-light-on-error border-light-error' : 'bg-light-surface-container text-light-primary border-light-outline-variant'}`}>
            <Icon name="mic" className="text-body-md" />{listening ? t('post.recording') : t('post.voice_btn')}
          </button>
        </div>
        <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={lang === 'ar' ? 'مثال: بغيت كهربائي يصلح لوحة الكهرباء فالدار...' : 'Ex. : réparer le tableau électrique et poser 4 prises…'}
          className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-md p-gutter-md focus:border-light-primary focus:ring-light-primary" />
        <Btn variant="secondary" onClick={improve} loading={aiBusy} className="w-full min-h-[44px]"><Icon name="auto_awesome" className="text-title-md" />{t('post.ai_btn')}</Btn>
        {ai && (
          <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant animate-rise">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-light-secondary">{t('post.ai_missing_title')}</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">{ai.source === 'ai' ? t('post.ai_source_ai') : t('post.ai_source_rules')}</span>
            </div>
            <div className="flex flex-wrap gap-gutter-xs">
              {ai.missing.map((m) => {
                const on = chips.includes(m.id);
                return (
                  <button key={m.id} type="button" onClick={() => setChips(on ? chips.filter((c) => c !== m.id) : [...chips, m.id])}
                    className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${on ? 'bg-light-primary text-light-on-primary' : 'bg-light-secondary-container text-light-on-secondary-container'}`}>
                    {on ? '✓' : '+'} {m.id === 'hours' ? `${hoursOpt.find((h) => h.hours === hours)?.start}-${hoursOpt.find((h) => h.hours === hours)?.end}` : m[lang]}
                  </button>
                );
              })}
              {!ai.missing.length && <span className="font-label text-label-sm text-light-primary">✓</span>}
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm text-light-on-surface-variant">{t('post.done_means_label')}</label>
              <input value={doneMeans} onChange={(e) => setDoneMeans(e.target.value)} className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-md px-gutter-md py-gutter-sm" />
            </div>
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs text-light-primary"><Icon name="description" className="text-body-md" /><span className="font-label text-label-sm">{t('post.contract_card')}</span></div>
              <p className="font-body text-body-md">{contractPreview}</p>
            </div>
          </div>
        )}
      </div>

      {/* 2. Map */}
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-xs">
          <span className="font-title text-title-md">{t('post.map_title')}</span>
          <div className="flex items-center gap-gutter-xs">
            <button type="button" onClick={() => setPinMode('work')} className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${pinMode === 'work' ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container border border-light-outline-variant'}`}>{t('post.pin_work')}</button>
            <button type="button" onClick={() => setPinMode('pickup')} className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${pinMode === 'pickup' ? 'bg-light-secondary text-light-on-secondary' : 'bg-light-surface-container border border-light-outline-variant'}`}>{t('post.pin_pickup')}</button>
          </div>
        </div>
        <MapSvg work={work} pickup={pickup} mode={pinMode} onPick={(p) => (pinMode === 'work' ? setWork(p) : setPickup(p))} />
        <span className="font-body text-label-sm text-light-on-surface-variant">{lang === 'ar' ? 'ورك على الخريطة باش تحط' : 'Touchez la carte pour placer'} : {pinMode === 'work' ? t('post.pin_work') : t('post.pin_pickup')}</span>
      </div>

      {/* 3. Schedule + crew size */}
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md">{t('post.schedule_title')}</h2>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">{t('post.date_label')}</label>
            <input type="date" min={isoDay(minDays)} value={date} onChange={(e) => setDate(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm px-gutter-sm py-gutter-sm" />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-sm text-light-on-surface-variant">{t('post.hours_label')}</label>
            <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm px-gutter-sm py-gutter-sm">
              {hoursOpt.map((h) => <option key={h.hours} value={h.hours}>{h.start} - {h.end} ({h.hours}h)</option>)}
            </select>
          </div>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant">{t('post.date_hint', { h: q.isBulk ? cfg?.leadTime.bulk ?? 48 : cfg?.leadTime.occasional ?? 4 })}</span>
        <div className="grid grid-cols-2 gap-gutter-md">
          <Stepper label={t('post.days_label')} value={days} onChange={setDays} min={1} max={30} />
          <Stepper label={t('post.workers_label')} value={workers} onChange={setWorkers} min={1} max={200} />
        </div>
        {q.isBulk && (
          <div className="rounded-md bg-light-secondary-container text-light-on-secondary-container p-gutter-sm flex items-center gap-gutter-sm animate-rise">
            <Icon name="groups" className="text-title-md" /><span className="font-label text-label-sm">{t('post.bulk_notice', { n: threshold })}</span>
          </div>
        )}
      </div>

      {/* 4. Add-ons */}
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md">{t('post.addons_title')}</h2>
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col"><span className="font-label text-label-lg">{t('post.backup_title')}</span><span className="font-body text-label-sm text-light-on-surface-variant">{t('post.backup_sub')}</span></div>
          <div className="flex items-center gap-gutter-xs shrink-0">
            <button type="button" onClick={() => setBackup(Math.max(0, backup - 1))} className="w-9 h-9 rounded-md bg-light-surface-container border border-light-outline-variant font-headline text-title-md">−</button>
            <span className="w-6 text-center font-headline text-title-md tabular-nums">{backup}</span>
            <button type="button" onClick={() => setBackup(backup + 1)} className="w-9 h-9 rounded-md bg-light-surface-container border border-light-outline-variant font-headline text-title-md">+</button>
          </div>
        </div>
        <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
          <div className="flex flex-col"><span className="font-label text-label-lg">{t('post.transport_all')}</span><span className="font-body text-label-sm text-light-primary">{t('post.transport_sub')}</span></div>
          <input type="checkbox" checked={transport} onChange={(e) => setTransport(e.target.checked)} className="w-5 h-5 rounded text-light-primary focus:ring-light-primary" />
        </label>
        {q.isBulk && (
          <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant animate-rise">
            <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div className="flex flex-col"><span className="font-label text-label-lg">{t('post.fav_first')}</span><span className="font-body text-label-sm text-light-on-surface-variant">{t('post.fav_first_sub')}</span></div>
              <input type="checkbox" checked={favFirst} onChange={(e) => setFavFirst(e.target.checked)} className="w-5 h-5 rounded text-light-primary focus:ring-light-primary" />
            </label>
            <label className="flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div className="flex flex-col"><span className="font-label text-label-lg">{t('post.autopick_title')}</span><span className="font-body text-label-sm text-light-on-surface-variant">{t('post.autopick_sub')}</span></div>
              <input type="checkbox" checked={autoPick} onChange={(e) => setAutoPick(e.target.checked)} className="w-5 h-5 rounded text-light-primary focus:ring-light-primary" />
            </label>
          </div>
        )}
      </div>

      {/* 5. Wage (InDrive-style) */}
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <span className="font-title text-title-md">{t('post.wage_title')}</span>
          <span className="font-label text-label-sm text-light-primary">{lang === 'ar' ? 'المقترح' : 'Conseillé'} : {svc?.wage} MAD</span>
        </div>
        <div className="flex items-center justify-between gap-gutter-sm">
          <button type="button" onClick={() => setWage(Math.max(0, wage - 10))} className="h-12 px-gutter-lg rounded-md bg-light-surface-container border border-light-outline-variant font-headline text-title-md tabular-nums">−10</button>
          <div className="flex items-center gap-gutter-xs">
            <input type="number" value={wage} onChange={(e) => setWage(parseInt(e.target.value || '0', 10))} className="w-24 text-center rounded-md border border-light-outline-variant bg-light-surface-container-low font-display text-display-lg-mobile text-light-primary tabular-nums py-gutter-xs" />
            <span className="font-label text-label-lg text-light-on-surface-variant">{t('common.mad')}</span>
          </div>
          <button type="button" onClick={() => setWage(wage + 10)} className="h-12 px-gutter-lg rounded-md bg-light-surface-container border border-light-outline-variant font-headline text-title-md tabular-nums">+10</button>
        </div>
        <p className="font-body text-label-sm text-light-on-surface-variant text-center">{t('post.wage_hint')}</p>
        {belowFloor && (
          <div className="rounded-md bg-light-error-container text-light-on-error-container p-gutter-md flex items-start gap-gutter-sm">
            <Icon name="gavel" className="text-title-md shrink-0" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg">{lang === 'ar' ? `أقل من الحد القانوني (${floor} درهم)` : `Sous le minimum légal (${floor} MAD)`}</span>
              <span className="font-body text-label-sm">{lang === 'ar' ? 'النشر ممنوع قانونياً (غرامة محتملة بين 25,000 و 30,000 درهم).' : 'Publication bloquée (amende possible de 25 000 à 30 000 MAD).'}</span>
            </div>
          </div>
        )}
      </div>

      {/* 6. Summary + publish */}
      <div className="rounded-lg bg-light-surface-container-lowest border-2 border-light-primary p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between"><span className="font-body text-body-md text-light-on-surface-variant">{lang === 'ar' ? 'الأجور' : 'Salaires'} ({workers} × {days} × {wage})</span><span className="font-headline text-title-md tabular-nums">{mad(q.wagesTotal)} MAD</span></div>
        {q.addonsTotal > 0 && <div className="flex items-center justify-between"><span className="font-body text-body-md text-light-on-surface-variant">{t('post.addons_row')}</span><span className="font-headline text-title-md tabular-nums">{mad(q.addonsTotal)} MAD</span></div>}
        <div className="flex items-center justify-between">
          <span className="font-body text-body-md text-light-on-surface-variant">{t('post.mowqf_fee')}</span>
          {q.launchOffer ? (
            <div className="flex items-center gap-gutter-xs"><span className="font-mono text-mono-sm text-light-on-surface-variant line-through tabular-nums">{mad(q.feeNormal)} MAD</span><span className="px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">{t('post.launch_zero')}</span></div>
          ) : <span className="font-headline text-title-md tabular-nums">{mad(q.feeCharged)} MAD</span>}
        </div>
        <div className="border-t border-light-outline-variant pt-gutter-sm flex items-center justify-between"><span className="font-headline text-title-md">{t('post.total_lock')}</span><span className="font-display text-headline-lg text-light-primary tabular-nums">{mad(q.total)} MAD</span></div>
        <p className="font-label text-label-sm text-light-primary text-center">{t('common.worker_full')}</p>
        <Btn onClick={publish} loading={publishing} disabled={belowFloor || wage <= 0} className="w-full mt-gutter-xs"><Icon name="publish" className="text-title-md" />{t('post.publish_btn')}</Btn>
      </div>

      <Sheet open={catSheet} onClose={() => setCatSheet(false)} title={t('home.services_title')}>
        <div className="grid grid-cols-3 gap-gutter-sm">
          {cfg?.services.map((s) => (
            <button key={s.id} type="button" onClick={() => { setCategory(s.id); setWage(s.wage); setAi(null); setCatSheet(false); }} className={`rounded-lg p-gutter-md flex flex-col items-center gap-gutter-xs border ${s.id === category ? 'border-light-primary bg-light-surface-variant' : 'border-light-outline-variant'}`}>
              <Icon name={s.icon} className="text-headline-lg text-light-primary" /><span className="font-label text-label-sm">{lang === 'ar' ? s.ar : s.fr}</span>
            </button>
          ))}
        </div>
      </Sheet>
      <Feedback open={!!published} title={lang === 'ar' ? 'تم نشر الخدمة بنجاح' : 'Mission publiée avec succès'} body={lang === 'ar' ? 'الخدمة دابا باينة للخدامة القراب ليك، بالدارجة وبالصوت.' : 'Visible par les ouvriers à proximité, en Darija et en audio.'}
        refId={published ? `JOB-${published.slice(0, 8).toUpperCase()}` : null} doneLabel={t('common.continue')} onDone={() => (window.location.href = `/employer/jobs/${published}`)} />
    </section>
  );
}

export default function Page() {
  return <Suspense><PostJob /></Suspense>;
}
