'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { BrandMark, Btn, Icon, PoweredByCih, SpeakBtn, Toaster, toast } from '@/components/ui';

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
    <main className="min-h-screen max-w-md mx-auto flex flex-col gap-gutter-xl p-gutter-xl">
      <Toaster />
      <header className="flex items-center justify-between pt-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <BrandMark size={52} />
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-headline-lg">موقف <span className="text-light-on-surface-variant font-label text-label-lg">Mowqf</span></h1>
            <PoweredByCih size="sm" />
          </div>
        </div>
        <SpeakBtn text="مرحبا بيك فموقف. نهار خدمة كيسالي بخلصة مضمونة. إلا كنتي كتقلب على خدمة، ورك على الزر الأخضر." audioKey="welcome" />
      </header>

      <section className="rounded-xl bg-light-primary text-light-on-primary p-gutter-xl flex flex-col gap-gutter-sm">
        <p className="font-display text-display-lg-mobile">نهار خدمة كيسالي بخلصة مضمونة</p>
        <p className="font-body text-body-lg opacity-90">A day of work always ends with a day&apos;s pay. 🔒 الخلصة محجوزة عند CIH قبل ما تبدا الخدمة.</p>
      </section>

      <section className="grid grid-cols-1 gap-gutter-md">
        <a href="/onboarding?role=WORKER" className="min-h-[72px] rounded-lg bg-light-surface-container-lowest border-2 border-light-primary p-gutter-lg flex items-center gap-gutter-md">
          <span className="w-14 h-14 rounded-lg bg-light-surface-variant text-light-primary flex items-center justify-center"><Icon name="engineering" className="text-display-lg" /></span>
          <div className="flex flex-col"><span className="font-headline text-headline-md">كنقلب على خدمة</span><span className="font-label text-label-sm text-light-on-surface-variant">Je cherche du travail</span></div>
        </a>
        <a href="/onboarding?role=EMPLOYER" className="min-h-[72px] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center gap-gutter-md">
          <span className="w-14 h-14 rounded-lg bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center"><Icon name="add_business" className="text-display-lg" /></span>
          <div className="flex flex-col"><span className="font-headline text-headline-md">عندي خدمة</span><span className="font-label text-label-sm text-light-on-surface-variant">Je cherche des ouvriers</span></div>
        </a>
      </section>

      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md">عندي حساب · Connexion</h2>
        <input dir="ltr" inputMode="tel" placeholder="06 XX XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm" />
        <div className="flex gap-gutter-sm">
          <input dir="ltr" inputMode="numeric" value={otp} onChange={(e) => setOtp(e.target.value)} className="w-32 rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm" />
          <Btn onClick={login} loading={busy} className="flex-1" disabled={phone.length < 9}>دخول</Btn>
        </div>
        <span className="font-mono text-mono-sm text-light-secondary">OTP sandbox: 123456</span>
      </section>

      {quick.length > 0 && (
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface-variant">حسابات التجربة · Démo</h2>
          {quick.map((q) => (
            <button key={q.p} type="button" onClick={() => go(q.u.id, q.u.role)} className="p-gutter-md rounded-md bg-light-surface-container flex items-center justify-between font-label text-label-lg">
              <span>{q.label}</span><Icon name={q.icon} className="text-light-primary" />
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
    </main>
  );
}
