'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { translate, Lang } from '@/lib/i18n';
import { useApi } from '@/lib/client';
import { BrandMark, CihChip, DemoSwitcher, Icon, Sheet, Toaster } from '@/components/ui';

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: string, v?: Record<string, string | number>) => string; me: any };
const LangCtx = createContext<Ctx>({ lang: 'ar', setLang: () => {}, t: (k) => k, me: null });
export const useEmp = () => useContext(LangCtx);

export const STATUS_STYLE: Record<string, { icon: string; cls: string }> = {
  OPEN: { icon: 'campaign', cls: 'bg-light-secondary-container text-light-on-secondary-container' },
  FUNDED: { icon: 'lock', cls: 'bg-light-primary text-light-on-primary' },
  IN_PROGRESS: { icon: 'engineering', cls: 'bg-light-primary-container text-light-on-primary-container' },
  AWAITING_RELEASE: { icon: 'timer', cls: 'bg-light-surface-variant text-light-primary' },
  PAID: { icon: 'check_circle', cls: 'bg-light-surface-container text-light-primary border border-light-primary' },
  DISPUTED: { icon: 'warning', cls: 'bg-light-error-container text-light-on-error-container' },
  CANCELLED: { icon: 'cancel', cls: 'bg-light-surface-container text-light-on-surface-variant' },
};

export function StatusChip({ status }: { status: string }) {
  const { t } = useEmp();
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.OPEN;
  return (
    <span className={`inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${s.cls}`}>
      <Icon name={s.icon} className="text-body-md" />{t(`status.${status}`)}
    </span>
  );
}

const TABS = [
  { href: '/employer', icon: 'home', key: 'nav.home' },
  { href: '/employer/jobs', icon: 'assignment', key: 'nav.jobs' },
  { href: '/employer/favorites', icon: 'favorite', key: 'nav.favorites' },
  { href: '/employer/payments', icon: 'payments', key: 'nav.payments' },
  { href: '/employer/account', icon: 'person', key: 'nav.account' },
];

export function EmployerShell({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ar');
  const [switcher, setSwitcher] = useState(false);
  const [help, setHelp] = useState(false);
  const path = usePathname();
  const { data: me, error } = useApi('/api/me', 10000);

  useEffect(() => {
    const saved = (typeof window !== 'undefined' && localStorage.getItem('mowqf.lang')) as Lang | null;
    if (saved === 'fr' || saved === 'ar') setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  useEffect(() => {
    if (error?.status === 401) window.location.href = '/';
    if (me && me.role !== 'EMPLOYER') window.location.href = '/worker';
  }, [me, error]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('mowqf.lang', l);
  };
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const active = (href: string) => (href === '/employer' ? path === '/employer' || path.startsWith('/employer/post') : path.startsWith(href));
  const persona = me ? (me.businessName || me.short) : '…';

  return (
    <LangCtx.Provider value={{ lang, setLang, t, me }}>
      <Toaster />
      <div className="min-h-screen bg-light-surface flex flex-col">
        <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur border-b border-light-outline-variant">
          <div className="max-w-md md:max-w-3xl lg:max-w-7xl mx-auto px-gutter-lg lg:px-gutter-xl py-gutter-sm flex items-center justify-between gap-gutter-sm">
            <button type="button" onClick={() => setSwitcher(true)} className="flex items-center gap-gutter-sm text-start rounded-md py-gutter-xs px-gutter-xs hover:bg-light-surface-container-low min-w-0">
              <BrandMark size={36} />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-gutter-xs">
                  <span className="font-headline text-title-md">{t('brand.name')}</span>
                  <span className="px-gutter-xs py-0.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm max-w-[110px] md:max-w-[220px] truncate">{persona}</span>
                </div>
                <span className="font-body text-label-sm text-light-on-surface-variant">{t('header.switch_hint')}</span>
              </div>
            </button>
            <div className="flex items-center gap-gutter-xs">
              <CihChip />
              <button type="button" onClick={() => setLang(lang === 'ar' ? 'fr' : 'ar')} className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant font-label text-label-sm">
                <Icon name="translate" className="text-body-md text-light-primary" />{lang === 'ar' ? 'FR' : 'الدارجة'}
              </button>
              <button type="button" onClick={() => setHelp(true)} aria-label="help" className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container border border-light-outline-variant">
                <Icon name="support_agent" className="text-title-md text-light-error" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 w-full max-w-md md:max-w-3xl lg:max-w-7xl mx-auto lg:px-gutter-xl lg:flex lg:gap-gutter-xl">
          {/* Desktop: side rail instead of the bottom bar */}
          <aside className="hidden lg:flex flex-col gap-gutter-xs w-64 shrink-0 sticky top-[69px] self-start pt-gutter-lg">
            <a href="/employer/post" className="mb-gutter-md flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-lg bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-95">
              <Icon name="add_circle" className="text-headline-md" />{t('home.new_job_cta')}
            </a>
            {TABS.map((tab) => (
              <a key={tab.href} href={tab.href} className={`flex items-center gap-gutter-md px-gutter-lg py-gutter-md rounded-lg font-label text-label-lg transition-colors duration-state-change ${active(tab.href) ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant hover:bg-light-surface-container'}`}>
                <Icon name={tab.icon} className={`text-headline-md ${active(tab.href) ? 'text-brand-orange' : ''}`} fill={active(tab.href)} />{t(tab.key)}
              </a>
            ))}
            <div className="mt-gutter-xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col items-start gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant">{lang === 'ar' ? 'الخلصة محجوزة عند' : 'Paiements sécurisés par'}</span>
              <img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: 22, width: 'auto' }} draggable={false} />
            </div>
          </aside>
          <main className="flex-1 min-w-0 pb-24 lg:pb-gutter-xl">{children}</main>
        </div>

        <nav className="lg:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md md:max-w-3xl z-30 bg-light-surface-container-lowest border-t border-light-outline-variant grid grid-cols-5">
          {TABS.map((tab) => (
            <a key={tab.href} href={tab.href} className={`py-gutter-sm flex flex-col items-center justify-center gap-0.5 border-t-2 ${active(tab.href) ? 'text-light-primary border-brand-orange' : 'text-light-on-surface-variant border-transparent'}`}>
              <Icon name={tab.icon} className="text-headline-md" fill={active(tab.href)} />
              <span className="font-label text-label-sm">{t(tab.key)}</span>
            </a>
          ))}
        </nav>
      </div>
      <DemoSwitcher open={switcher} onClose={() => setSwitcher(false)} lang={lang} />
      <Sheet open={help} onClose={() => setHelp(false)} title={lang === 'ar' ? 'الدعم والمساعدة' : 'Aide & Support'}>
        <a href="tel:0522001122" className="p-gutter-md rounded-md bg-light-surface-container-low flex items-center gap-gutter-sm font-label text-label-lg"><Icon name="call" className="text-light-primary" />0522-00-11-22</a>
        <a href="https://wa.me/212522001122" className="p-gutter-md rounded-md bg-light-surface-container-low flex items-center gap-gutter-sm font-label text-label-lg"><Icon name="chat" className="text-light-secondary" />WhatsApp Support (Darija / FR)</a>
      </Sheet>
    </LangCtx.Provider>
  );
}
