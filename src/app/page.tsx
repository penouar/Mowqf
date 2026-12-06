'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { BrandMark, Btn, Icon, PoweredByCih, SpeakBtn, Toaster, toast } from '@/components/ui';

const WELCOME = 'مرحبا بيك فموقف. نهار خدمة كيسالي بخلصة مضمونة. إلا كنتي كتقلب على خدمة، ورك على الزر الأول.';

// Landing: choose a role (sign-up), log in with phone + OTP, or jump into a demo account.
export default function Landing() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('123456');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<any[]>([]);

  useEffect(() => {
    api('/api/me').then((u) => { window.location.href = u.role === 'WORKER' ? '/worker' : '/employer'; }).catch(() => {});
    api<any[]>('/api/auth/demo').then(setDemo).catch(() => {});
  }, []);

  const login = async () => {
    setBusy(true);
    try {
      const r = await api('/api/auth/login', { body: { phone, otp } });
      if (r.needsSignup) window.location.href = `/onboarding?phone=${encodeURIComponent(phone)}`;
      else window.location.href = r.user.role === 'WORKER' ? '/worker' : '/employer';
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const go = async (id: string, role: string) => {
    await api('/api/auth/demo', { body: { userId: id } });
    window.location.href = role === 'WORKER' ? '/worker' : '/employer';
  };
  const pick = (phoneNo: string) => demo.find((u) => u.phone === phoneNo);
  const quick = [
    { p: '212661000001', label: 'سلمى · مشغلة (فردي)', icon: 'person' },
    { p: '212661000002', label: 'فيرمة أطلس · شركة (جماعي)', icon: 'domain' },
    { p: '212662000001', label: 'حميد · خدام', icon: 'engineering' },
  ].map((q) => ({ ...q, u: pick(q.p) })).filter((q) => q.u);

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-2">
      <Toaster />

      {/* Brand panel: full-height navy on desktop, compact hero on phones */}
      <section className="relative overflow-hidden bg-light-primary text-light-on-primary lg:min-h-screen lg:sticky lg:top-0 flex flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -start-24 w-72 h-72 rounded-full bg-brand-orange/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-20 -end-16 w-64 h-64 rounded-full bg-light-primary-container blur-2xl" />
        <div className="relative w-full max-w-md lg:max-w-lg mx-auto px-gutter-xl pt-gutter-xl pb-section lg:py-section flex flex-col gap-gutter-xl lg:justify-center lg:flex-1">
          <div className="flex justify-end lg:hidden">
            <SpeakBtn text={WELCOME} audioKey="welcome" className="bg-light-surface-container-lowest" />
          </div>
          <div className="flex flex-col items-center text-center gap-gutter-md">
            <span className="rounded-[28px] bg-light-surface-container-lowest/10 p-gutter-sm ring-1 ring-white/15 shadow-2xl animate-pop">
              <BrandMark size={128} />
            </span>
            <div className="flex flex-col items-center gap-gutter-xs">
              <h1 className="font-display text-display-lg">موقف</h1>
              <span className="font-label text-label-lg tracking-[0.3em] text-light-on-primary-container" dir="ltr">MOWQF</span>
            </div>
            <PoweredByCih size="lg" />
          </div>
          <div className="flex flex-col gap-gutter-sm text-center lg:text-start">
            <p className="font-headline text-headline-lg">نهار خدمة كيسالي <span className="text-brand-orange">بخلصة مضمونة</span></p>
            <p className="font-body text-body-lg text-light-on-primary-container">A day of work always ends with a day&apos;s pay. 🔒 الخلصة محجوزة عند CIH قبل ما تبدا الخدمة.</p>
          </div>
          <ul className="hidden lg:grid grid-cols-3 gap-gutter-sm">
            {[
              { i: 'lock', t: 'خلصة محجوزة', d: 'Escrow CIH' },
              { i: 'bolt', t: 'تخلص فنفس النهار', d: 'Paiement instantané' },
              { i: 'record_voice_over', t: 'بالدارجة وبالصوت', d: 'Darija + voix' },
            ].map((f) => (
              <li key={f.i} className="rounded-lg bg-white/5 ring-1 ring-white/10 p-gutter-md flex flex-col gap-gutter-xs">
                <Icon name={f.i} className="text-headline-md text-brand-orange" />
                <span className="font-label text-label-lg">{f.t}</span>
                <span className="font-label text-label-sm text-light-on-primary-container">{f.d}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Actions */}
      <div className="w-full max-w-md lg:max-w-lg mx-auto px-gutter-xl -mt-gutter-xl lg:mt-0 pb-gutter-xl lg:py-section flex flex-col gap-gutter-xl lg:justify-center relative">
        <div className="hidden lg:flex items-center justify-between">
          <h2 className="font-headline text-headline-lg">مرحبا بيك 👋</h2>
          <SpeakBtn text={WELCOME} audioKey="welcome" />
        </div>

        <section className="grid grid-cols-1 gap-gutter-md">
          <a href="/onboarding?role=WORKER" className="min-h-[72px] rounded-lg bg-light-surface-container-lowest border-2 border-light-primary p-gutter-lg flex items-center gap-gutter-md shadow-sm hover:shadow-md transition-shadow duration-state-change">
            <span className="w-14 h-14 rounded-lg bg-light-primary text-brand-orange flex items-center justify-center"><Icon name="engineering" className="text-display-lg" /></span>
            <div className="flex flex-col flex-1"><span className="font-headline text-headline-md">كنقلب على خدمة</span><span className="font-label text-label-sm text-light-on-surface-variant">Je cherche du travail</span></div>
            <Icon name="chevron_left" className="text-headline-md text-light-secondary" />
          </a>
          <a href="/onboarding?role=EMPLOYER" className="min-h-[72px] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center gap-gutter-md shadow-sm hover:shadow-md transition-shadow duration-state-change">
            <span className="w-14 h-14 rounded-lg bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center"><Icon name="add_business" className="text-display-lg" /></span>
            <div className="flex flex-col flex-1"><span className="font-headline text-headline-md">عندي خدمة</span><span className="font-label text-label-sm text-light-on-surface-variant">Je cherche des ouvriers</span></div>
            <Icon name="chevron_left" className="text-headline-md text-light-secondary" />
          </a>
        </section>

        <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-md">عندي حساب · Connexion</h2>
          <input dir="ltr" inputMode="tel" placeholder="06 XX XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm focus:border-light-primary focus:ring-light-primary" />
          <div className="flex gap-gutter-sm">
            <input dir="ltr" inputMode="numeric" value={otp} onChange={(e) => setOtp(e.target.value)} className="w-32 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm focus:border-light-primary focus:ring-light-primary" />
            <Btn onClick={login} loading={busy} className="flex-1" disabled={phone.length < 9}>دخول</Btn>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant">OTP sandbox: 123456</span>
        </section>

        {quick.length > 0 && (
          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface-variant">حسابات التجربة · Démo</h2>
            {quick.map((q) => (
              <button key={q.p} type="button" onClick={() => go(q.u.id, q.u.role)} className="p-gutter-md rounded-md bg-light-surface-container hover:bg-light-surface-container-high flex items-center justify-between font-label text-label-lg transition-colors duration-state-change">
                <span>{q.label}</span><Icon name={q.icon} className="text-light-secondary" />
              </button>
            ))}
            <a href="/admin" className="font-mono text-mono-sm text-light-secondary text-center pt-gutter-sm">CIH API log · /admin</a>
          </section>
        )}

        <footer className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-md text-center">
          <span className="font-label text-label-sm text-light-on-surface-variant">شريك بنكي رسمي · Partenaire bancaire officiel</span>
          <div className="flex items-center justify-center gap-gutter-lg" dir="ltr">
            <span className="flex items-center gap-gutter-sm"><BrandMark size={36} /><span className="font-headline text-title-md">Mowqf</span></span>
            <span className="w-px h-8 bg-light-outline-variant" aria-hidden="true" />
            <img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: 30, width: 'auto' }} draggable={false} />
          </div>
          <p className="font-body text-label-sm text-light-on-surface-variant">Wallet, escrow & paiements opérés via les API CIH Bank · الخلصة والمحفظة عبر CIH Bank</p>
        </footer>
      </div>
    </main>
  );
}
