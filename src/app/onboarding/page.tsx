'use client';
// Sign-up in Darija: phone OTP -> CIN scan + selfie (simulated OCR/liveness) -> location -> skills
// -> CIH wallet N1 created and upgraded to N2 (Wallet API 3.2, 3.3, 3.13).
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, shrinkImage, useConfig } from '@/lib/client';
import { BrandMark, PoweredByCih, Btn, Icon, SpeakBtn, Toaster, toast } from '@/components/ui';
import { DISTRICTS } from '@/lib/geo';

type Role = 'WORKER' | 'EMPLOYER';

function Onboarding() {
  const sp = useSearchParams();
  const { data: cfg } = useConfig();
  const [role, setRole] = useState<Role | null>((sp.get('role') as Role) || null);
  const [step, setStep] = useState(role ? 1 : 0);
  const [phone, setPhone] = useState(sp.get('phone') || '');
  const [otp, setOtp] = useState('123456');
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState('');
  const [cin, setCin] = useState('');
  const [cinScan, setCinScan] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [isBusiness, setIsBusiness] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [done, setDone] = useState<{ contract?: string } | null>(null);

  useEffect(() => { if (role && step === 0) setStep(1); }, [role, step]);

  const onCin = async (f?: File) => {
    if (!f) return;
    setCinScan(await shrinkImage(f));
    setOcrBusy(true);
    // Simulated OCR: a real build would call an ID-reading SDK here.
    setTimeout(() => {
      if (!cin) setCin(`B${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Math.floor(100000 + Math.random() * 899999)}`);
      setOcrBusy(false);
      toast('✅ تقرات لاكارط');
    }, 1400);
  };
  const onSelfie = async (f?: File) => { if (f) setSelfie(await shrinkImage(f, 320)); };

  const locate = () => {
    if (!navigator.geolocation) return toast('GPS ما خدامش، ختار الحي', 'error');
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'موقعي (GPS)' }),
      () => toast('ما قدرناش ناخدو الموقع، ختار الحي من اللائحة', 'error'),
      { timeout: 8000 },
    );
  };

  const submit = async () => {
    setBusy(true);
    setProgress(['PreCreateClientAccount · Wallet 3.2']);
    const t1 = setTimeout(() => setProgress((p) => [...p, 'ActivateClientAccount · Wallet 3.3']), 500);
    const t2 = setTimeout(() => setProgress((p) => [...p, 'Upgrade N2 (CIN) · Wallet 3.13']), 1000);
    try {
      const r = await api('/api/onboarding', {
        body: { role, name, phone, otp, cin, cinScan: cinScan ?? undefined, selfie: selfie ?? undefined, lat: loc?.lat, lng: loc?.lng, skills, isBusiness: role === 'EMPLOYER' && isBusiness, businessName: businessName || undefined },
      });
      await new Promise((res) => setTimeout(res, 1300));
      setDone({ contract: r.user.walletContractId });
    } catch (e: any) {
      toast(e.message, 'error');
      setProgress([]);
    } finally {
      clearTimeout(t1); clearTimeout(t2);
      setBusy(false);
    }
  };

  const isWorker = role === 'WORKER';
  const totalSteps = 4;
  const header = (title: string, speakText: string) => (
    <div className="flex items-center justify-between gap-gutter-sm">
      <div className="flex flex-col">
        <span className="font-mono text-mono-sm text-light-secondary">{step}/{totalSteps}</span>
        <h1 className="font-headline text-headline-lg">{title}</h1>
      </div>
      <SpeakBtn text={speakText} />
    </div>
  );

  if (done) {
    return (
      <main className="min-h-screen max-w-md mx-auto flex flex-col items-center justify-center gap-gutter-lg p-gutter-xl text-center">
        <div className="w-20 h-20 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center animate-pop"><Icon name="verified" className="text-display-lg" fill /></div>
        <h1 className="font-headline text-headline-lg">مرحبا بيك فموقف!</h1>
        {done.contract ? (
          <div className="rounded-lg bg-light-surface-variant text-light-primary p-gutter-lg flex flex-col gap-gutter-xs w-full">
            <span className="font-headline text-title-md">حساب CIH ديالك واجد ✅</span>
            <span className="font-label text-label-sm">المستوى N2 · حتى 5,000 درهم</span>
            <span className="font-mono text-mono-sm" dir="ltr">{done.contract}</span>
          </div>
        ) : (
          <p className="font-body text-body-lg text-light-on-surface-variant">حسابك واجد. حلّ حساب CIH Pro من «حسابي» باش تخلّص الطاقم.</p>
        )}
        <SpeakBtn text="مرحبا بيك فموقف. حساب سي إي إتش ديالك واجد. الخلصة ديالك غادي تدخل ليه نيشان." size="lg" />
        <Btn size="lg" className="w-full" onClick={() => (window.location.href = isWorker ? '/worker' : '/employer')}>{isWorker ? 'دخول للخدمات' : 'دخول'}</Btn>
      </main>
    );
  }

  return (
    <main className="min-h-screen max-w-md md:max-w-lg mx-auto flex flex-col gap-gutter-lg p-gutter-xl">
      <Toaster />
      <div className="flex flex-col items-center gap-gutter-sm pt-gutter-sm">
        <BrandMark size={64} />
        <PoweredByCih size="sm" />
      </div>
      <a href="/" className="self-start inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container font-label text-label-sm"><Icon name="arrow_forward" />رجوع</a>
      <div className="grid gap-gutter-xs" style={{ gridTemplateColumns: `repeat(${totalSteps}, 1fr)` }}>
        {Array.from({ length: totalSteps }).map((_, i) => <div key={i} className={`h-1.5 rounded-full ${i < step ? 'bg-light-primary' : 'bg-light-surface-container'}`} />)}
      </div>

      {step === 0 && (
        <>
          <h1 className="font-headline text-headline-lg">شكون نتا؟</h1>
          {(['WORKER', 'EMPLOYER'] as Role[]).map((r) => (
            <button key={r} type="button" onClick={() => setRole(r)} className="p-gutter-lg rounded-lg border-2 border-light-outline-variant flex items-center gap-gutter-md">
              <Icon name={r === 'WORKER' ? 'engineering' : 'add_business'} className="text-display-lg text-light-primary" />
              <span className="font-headline text-headline-md">{r === 'WORKER' ? 'كنقلب على خدمة' : 'عندي خدمة'}</span>
            </button>
          ))}
        </>
      )}

      {step === 1 && (
        <>
          {header('رقم التيليفون', 'كتب رقم التيليفون ديالك، غادي يوصلك كود.')}
          <div className="flex items-center gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
            <Icon name="call" className="text-headline-md text-light-primary" />
            <input dir="ltr" inputMode="tel" autoFocus placeholder="06 XX XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} className="flex-1 border-0 bg-transparent font-mono text-headline-md focus:ring-0" />
          </div>
          {otpSent && (
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg">الكود اللي وصلك (SMS)</span>
              <input dir="ltr" inputMode="numeric" value={otp} onChange={(e) => setOtp(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-headline-md text-center tracking-[0.5em] py-gutter-sm" />
              <span className="font-mono text-mono-sm text-light-secondary">OTP sandbox: 123456</span>
            </div>
          )}
          <Btn size="lg" className="w-full" disabled={phone.replace(/\D/g, '').length < 9} onClick={() => (otpSent ? setStep(2) : setOtpSent(true))}>{otpSent ? 'تأكيد ✓' : 'صيفط ليا الكود'}</Btn>
        </>
      )}

      {step === 2 && (
        <>
          {header('لاكارط والسيلفي', 'صوّر لاكارط ديالك من القدام، ومن بعد دير سيلفي.')}
          <label className={`rounded-lg border-2 border-dashed ${cinScan ? 'border-light-primary bg-light-surface-variant' : 'border-light-outline-variant bg-light-surface-container-lowest'} p-gutter-lg flex items-center gap-gutter-md cursor-pointer`}>
            {cinScan ? <img src={cinScan} alt="" className="w-20 h-14 object-cover rounded" /> : <Icon name="badge" className="text-display-lg text-light-primary" />}
            <div className="flex flex-col flex-1">
              <span className="font-headline text-title-md">{cinScan ? 'لاكارط ✅' : 'صوّر لاكارط (CIN)'}</span>
              <span className="font-label text-label-sm text-light-on-surface-variant">{ocrBusy ? 'كنقراو المعلومات…' : 'القدام ديال لاكارط'}</span>
            </div>
            {ocrBusy && <Icon name="progress_activity" className="animate-spin text-light-primary" />}
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onCin(e.target.files?.[0])} />
          </label>
          <label className={`rounded-lg border-2 border-dashed ${selfie ? 'border-light-primary bg-light-surface-variant' : 'border-light-outline-variant bg-light-surface-container-lowest'} p-gutter-lg flex items-center gap-gutter-md cursor-pointer`}>
            {selfie ? <img src={selfie} alt="" className="w-14 h-14 object-cover rounded-full" /> : <Icon name="face" className="text-display-lg text-light-primary" />}
            <div className="flex flex-col flex-1">
              <span className="font-headline text-title-md">{selfie ? 'السيلفي ✅' : 'دير سيلفي'}</span>
              <span className="font-label text-label-sm text-light-on-surface-variant">باش نتأكدو بلي نتا مول لاكارط</span>
            </div>
            <input type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => onSelfie(e.target.files?.[0])} />
          </label>
          <div className="grid grid-cols-1 gap-gutter-sm">
            <input placeholder="الإسم الكامل" value={name} onChange={(e) => setName(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-lg px-gutter-md py-gutter-sm" />
            <input dir="ltr" placeholder="CIN: BK123456" value={cin} onChange={(e) => setCin(e.target.value.toUpperCase())} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm" />
          </div>
          <Btn size="lg" className="w-full" disabled={!cinScan || !selfie || name.trim().length < 2 || !/^[A-Z]{1,2}\d{3,7}$/.test(cin)} onClick={() => setStep(3)}>كمّل ✓</Btn>
        </>
      )}

      {step === 3 && (
        <>
          {header('فين ساكن؟', 'ورك على الزر باش ناخدو البلاصة ديالك، ولا ختار الحي.')}
          <Btn size="lg" variant="tonal" className="w-full" onClick={locate}><Icon name="my_location" />{loc?.label === 'موقعي (GPS)' ? 'موقعي ✅' : 'خود موقعي (GPS)'}</Btn>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {DISTRICTS.map((d) => (
              <button key={d.fr} type="button" onClick={() => setLoc({ lat: d.lat, lng: d.lng, label: d.ar })}
                className={`p-gutter-md rounded-md font-label text-label-lg border ${loc?.label === d.ar ? 'bg-light-primary text-light-on-primary border-light-primary' : 'bg-light-surface-container-lowest border-light-outline-variant'}`}>{d.ar}</button>
            ))}
          </div>
          <Btn size="lg" className="w-full" disabled={!loc} onClick={() => setStep(4)}>كمّل ✓</Btn>
        </>
      )}

      {step === 4 && (
        <>
          {isWorker ? (
            <>
              {header('شنو كتعرف تدير؟', 'ختار الخدمات اللي كتعرف تديرها. تقدر تختار بزاف.')}
              <div className="grid grid-cols-3 gap-gutter-sm">
                {cfg?.services.map((s) => {
                  const on = skills.includes(s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => setSkills(on ? skills.filter((x) => x !== s.id) : [...skills, s.id])}
                      className={`rounded-lg p-gutter-md flex flex-col items-center gap-gutter-xs border-2 ${on ? 'border-light-primary bg-light-surface-variant text-light-primary' : 'border-light-outline-variant bg-light-surface-container-lowest'}`}>
                      <Icon name={s.icon} className="text-display-lg-mobile" fill={on} />
                      <span className="font-label text-label-sm">{s.ar}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {header('نوع الحساب', 'واش نتا شخص ولا شركة؟')}
              {[{ b: false, t: 'شخص (حساب فردي)', d: 'محفظة CIH N2 · حتى 5,000 درهم', i: 'person' }, { b: true, t: 'شركة / فيرمة', d: 'حساب CIH Pro (BaaS) · مبالغ كبيرة', i: 'domain' }].map((o) => (
                <button key={String(o.b)} type="button" onClick={() => setIsBusiness(o.b)} className={`p-gutter-lg rounded-lg border-2 flex items-center gap-gutter-md text-start ${isBusiness === o.b ? 'border-light-primary bg-light-surface-variant' : 'border-light-outline-variant'}`}>
                  <Icon name={o.i} className="text-display-lg-mobile text-light-primary" />
                  <div className="flex flex-col"><span className="font-headline text-title-md">{o.t}</span><span className="font-label text-label-sm text-light-on-surface-variant">{o.d}</span></div>
                </button>
              ))}
              {isBusiness && <input placeholder="إسم الشركة" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm" />}
            </>
          )}
          {progress.length > 0 && (
            <div className="rounded-md bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs font-mono text-mono-sm" dir="ltr">
              {progress.map((p) => <span key={p} className="text-light-primary">✓ {p}</span>)}
            </div>
          )}
          <Btn size="lg" className="w-full" loading={busy} disabled={isWorker ? skills.length === 0 : isBusiness && !businessName} onClick={submit}>
            {isWorker || !isBusiness ? 'حلّ حساب CIH ديالي' : 'تسجيل'}
          </Btn>
        </>
      )}
    </main>
  );
}

export default function Page() {
  return <Suspense><Onboarding /></Suspense>;
}
