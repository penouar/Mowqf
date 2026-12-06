'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useApi } from '@/lib/client';
import { BrandMark, CihChip, DemoSwitcher, Icon, Sheet, SpeakBtn, Toaster } from '@/components/ui';

// Worker app shell: Darija only, 3 big tabs, voice everywhere.
const Ctx = createContext<{ me: any; services: any[] }>({ me: null, services: [] });
export const useWorker = () => useContext(Ctx);

const TABS = [
  { href: '/worker', icon: 'handyman', label: 'خدمة', speak: 'الخدمات القريبة ليك' },
  { href: '/worker/my-jobs', icon: 'assignment', label: 'خدماتي', speak: 'الخدمات ديالي' },
  { href: '/worker/money', icon: 'account_balance_wallet', label: 'فلوسي', speak: 'الفلوس ديالي' },
];

export function WorkerShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data: me, error } = useApi('/api/me', 8000);
  const { data: cfg } = useApi('/api/config', 0);
  const { data: myJobs } = useApi<any[]>(me ? '/api/worker/my-jobs' : null, 3000);
  const [switcher, setSwitcher] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
  }, []);
  useEffect(() => {
    if (error?.status === 401) window.location.href = '/';
    if (me && me.role !== 'WORKER') window.location.href = '/employer';
  }, [me, error]);

  // The big moment: as soon as a wage lands, jump to the "paid" screen (once per job).
  useEffect(() => {
    if (!myJobs || path.startsWith('/worker/paid')) return;
    const paid = myJobs.find((j) => j.my?.status === 'PAID' && j.my.paidAmount > 0 && j.my.paidAt && Date.now() - new Date(j.my.paidAt).getTime() < 15 * 60_000 && !localStorage.getItem(`mowqf.paid.${j.my.applicationId}`));
    if (paid) {
      localStorage.setItem(`mowqf.paid.${paid.my.applicationId}`, '1');
      window.location.href = `/worker/paid/${paid.id}`;
    }
  }, [myJobs, path]);

  const active = (href: string) => (href === '/worker' ? path === '/worker' || path.startsWith('/worker/jobs') : path.startsWith(href));
  const current = TABS.find((t) => active(t.href));

  return (
    <Ctx.Provider value={{ me, services: cfg?.services || [] }}>
      <Toaster />
      <div className="min-h-screen bg-light-surface flex flex-col pb-28 lg:pb-gutter-xl">
        <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur border-b border-light-outline-variant">
          <div className="max-w-[430px] md:max-w-2xl lg:max-w-6xl mx-auto px-page-margin lg:px-gutter-xl py-gutter-sm flex items-center justify-between gap-gutter-xs">
            <button type="button" onClick={() => setSwitcher(true)} className="flex items-center gap-gutter-sm text-start rounded-md p-1 hover:bg-light-surface-container-low">
              <BrandMark size={40} />
              <div>
                <div className="flex items-center gap-gutter-xs"><span className="font-headline text-title-md">موقف</span><Icon name="expand_more" className="text-body-md text-light-secondary" /></div>
                <p className="font-label text-label-sm text-light-on-surface-variant">{me ? `${me.short} · ${me.tier.ar}${me.rating ? ` ⭐ ${me.rating}` : ''}` : '…'}</p>
              </div>
            </button>
            <div className="flex items-center gap-gutter-xs">
              <CihChip tone="plain" />
              <button type="button" onClick={() => setHelp(true)} aria-label="مساعدة" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-error-container text-light-on-error-container"><Icon name="support_agent" className="text-title-md" /></button>
              <SpeakBtn text={current?.speak || 'مرحبا بيك فموقف'} audioKey={current ? `tab-${current.icon}` : 'welcome'} />
            </div>
          </div>
        </header>
        <div className="flex-1 w-full max-w-[430px] md:max-w-2xl lg:max-w-6xl mx-auto lg:px-gutter-xl lg:flex lg:gap-gutter-xl">
          {/* Desktop: side rail instead of the bottom bar */}
          <aside className="hidden lg:flex flex-col gap-gutter-xs w-60 shrink-0 sticky top-[73px] self-start pt-gutter-lg">
            {TABS.map((t) => (
              <a key={t.href} href={t.href} className={`flex items-center gap-gutter-md px-gutter-lg py-gutter-md rounded-lg font-label text-label-lg transition-colors duration-state-change ${active(t.href) ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container'}`}>
                <Icon name={t.icon} className={`text-headline-md ${active(t.href) ? 'text-brand-orange' : ''}`} fill={active(t.href)} />{t.label}
              </a>
            ))}
            <div className="mt-gutter-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col items-start gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">🔒 الخلصة محجوزة عند</span>
              <img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: 22, width: 'auto' }} draggable={false} />
            </div>
          </aside>
          <main className="flex-1 min-w-0 px-page-margin lg:px-0 pt-gutter-lg flex flex-col gap-gutter-md">{children}</main>
        </div>
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 max-w-[430px] md:max-w-2xl mx-auto bg-light-surface-container-lowest border-t border-light-outline-variant px-gutter-lg grid grid-cols-3 gap-gutter-sm">
          {TABS.map((t) => (
            <a key={t.href} href={t.href} className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-sm ${active(t.href) ? 'text-light-primary border-t-4 border-brand-orange' : 'text-light-on-surface-variant border-t-4 border-transparent'}`}>
              <Icon name={t.icon} className="text-headline-lg" fill={active(t.href)} />
              <span className="font-label text-label-lg">{t.label}</span>
            </a>
          ))}
        </nav>
      </div>
      <DemoSwitcher open={switcher} onClose={() => setSwitcher(false)} />
      <Sheet open={help} onClose={() => setHelp(false)} title="مساعدة موقف (بالدارجة)">
        <a href="tel:0522000000" className="w-full min-h-[48px] rounded-md bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center gap-gutter-sm"><Icon name="call" />عيط لينا: 0522-00-00-00</a>
        <a href="https://wa.me/212522000000" className="w-full min-h-[48px] rounded-md bg-light-surface-container font-label text-label-lg flex items-center justify-center gap-gutter-sm"><Icon name="chat" />واتساب موقف</a>
        <p className="font-mono text-mono-sm bg-light-surface-container-low p-gutter-sm rounded-md">طوارئ المغرب: الشرطة 19 · الدرك 177 · الوقاية المدنية 15</p>
      </Sheet>
    </Ctx.Provider>
  );
}

export function serviceAr(services: any[], id: string) {
  return services.find((s) => s.id === id) || { ar: id, icon: 'work' };
}
export function jobSpeech(j: any, services: any[]) {
  const s = serviceAr(services, j.category);
  return `${s.ar} ف${j.district}، ${j.wagePerDay} درهم للنهار، ${j.days} ${j.days > 1 ? 'أيام' : 'نهار'}${j.workersNeeded > 1 ? `، ${j.workersNeeded} خدامة` : ''}${j.transport ? '، النقل موفر' : ''}. الخلصة مضمونة عند سي إي إتش.`;
}
