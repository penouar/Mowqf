'use client';
import { useApi } from '@/lib/client';
import { Btn } from '@/components/ui';
import { useEmp } from '@/components/employer/shell';

export default function Favorites() {
  const { t, lang } = useEmp();
  const { data } = useApi<any[]>('/api/employer/favorites', 8000);
  const { data: cfg } = useApi<any>('/api/config', 0);
  return (
    <section className="p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-md">{t('fav.title')}</h1>
        <span className="font-label text-label-sm text-light-primary">{t('fav.sub')}</span>
      </div>
      {data && !data.length && <p className="font-body text-body-md text-light-on-surface-variant text-center py-gutter-lg">{t('fav.empty')}</p>}
      <div className="grid gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
      {data?.map((w) => {
        const skill = cfg?.services.find((s: any) => s.id === w.skills[0]);
        return (
          <div key={w.id} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <div className="flex items-center gap-gutter-xs">
                <span className="font-headline text-title-md">{w.name}</span>
                <span className="px-gutter-xs py-0.5 rounded-sm bg-light-surface-variant text-light-primary font-label text-label-sm">{w.tier[lang]}</span>
              </div>
              <span className="font-body text-label-sm text-light-on-surface-variant">{w.skills.map((s: string) => { const x = cfg?.services.find((c: any) => c.id === s); return x ? x[lang] : s; }).join(' · ')} · ★ {w.rating ?? '—'}{w.lastPaidAt ? ` · ${new Date(w.lastPaidAt).toLocaleDateString('fr-MA')}` : ''}</span>
            </div>
            <Btn size="sm" onClick={() => (window.location.href = `/employer/post?cat=${skill?.id || 'labour'}&workers=1`)}>{lang === 'ar' ? 'دعوة' : 'Inviter'}</Btn>
          </div>
        );
      })}
      </div>
    </section>
  );
}
