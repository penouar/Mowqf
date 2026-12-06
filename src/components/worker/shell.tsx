'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useApi } from '@/lib/client';
import { CihChip, DemoSwitcher, Icon, Sheet, SpeakBtn, Toaster } from '@/components/ui';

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
      <div className="min-h-screen max-w-[430px] mx-auto bg-light-surface flex flex-col pb-28">
        <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant px-page-margin py-gutter-sm flex items-center justify-between gap-gutter-xs">
          <button type="button" onClick={() => setSwitcher(true)} className="flex items-center gap-gutter-xs text-start rounded-md p-1 hover:bg-light-surface-container-low">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-primary text-light-on-primary shrink-0"><Icon name="handyman" className="text-headline-md" /></span>
            <div>
              <div className="flex items-center gap-gutter-xs"><span className="font-headline text-title-md">موقف</span><Icon name="expand_more" className="text-body-md text-light-primary" /></div>
              <p className="font-label text-label-sm text-light-on-surface-variant">{me ? `${me.short} · ${me.tier.ar}${me.rating ? ` ⭐ ${me.rating}` : ''}` : '…'}</p>
            </div>
          </button>
          <div className="flex items-center gap-gutter-xs">
            <CihChip tone="plain" />
            <button type="button" onClick={() => setHelp(true)} aria-label="مساعدة" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-error-container text-light-on-error-container"><Icon name="support_agent" className="text-title-md" /></button>
            <SpeakBtn text={current?.speak || 'مرحبا بيك فموقف'} audioKey={current ? `tab-${current.icon}` : 'welcome'} />
          </div>
        </header>
        <main className="flex-1 px-page-margin pt-gutter-lg flex flex-col gap-gutter-md">{children}</main>
        <nav className="fixed bottom-0 inset-x-0 z-30 max-w-[430px] mx-auto bg-light-surface-container-lowest border-t border-light-outline-variant px-gutter-lg grid grid-cols-3 gap-gutter-sm">
          {TABS.map((t) => (
            <a key={t.href} href={t.href} className={`flex flex-col items-center justify-center gap-gutter-xs py-gutter-sm ${active(t.href) ? 'text-light-primary border-t-4 border-light-primary' : 'text-light-on-surface-variant border-t-4 border-transparent'}`}>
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
