'use client';
import { useState } from 'react';
import { api, useApi } from '@/lib/client';
import { Btn, Icon, toast } from '@/components/ui';
import { useEmp } from '@/components/employer/shell';

const STEPS = [
  { api: 'SubmitKYB', ar: 'معلومات الشركة', fr: 'Entreprise', dAr: 'الإسم القانوني · ICE (15 رقم) · RC', dFr: 'Raison sociale · ICE (15 chiffres) · RC' },
  { api: 'SubmitKYC', ar: 'الشركاء فوق 25%', fr: 'Bénéficiaires > 25 %', dAr: 'المسيّر والشركاء — المجموع 100%', dFr: 'Dirigeant et bénéficiaires — total 100 %' },
  { api: 'VerifyIdentityProof', ar: 'التحقق من الهوية', fr: "Preuve d'identité", dAr: 'مسح لاكارط والسيلفي لكل مسيّر', dFr: 'Scan CIN + selfie pour chaque dirigeant' },
  { api: 'SignAgreement', ar: 'التوقيع الإلكتروني', fr: 'Signature électronique', dAr: 'المصادقة على شروط الحساب بالـ OTP (123456)', dFr: 'Signature du contrat pro par OTP (123456)' },
  { api: 'CreateAccount', ar: 'الحساب التجاري', fr: 'Compte Pro', dAr: 'merchantEnabled: true · RIB · IBAN', dFr: 'merchantEnabled: true · RIB · IBAN' },
];

export default function Account() {
  const { t, lang, me } = useEmp();
  const { data: kyb, mutate } = useApi<any>('/api/employer/kyb', 0);
  const [legalName, setLegalName] = useState('');
  const [ice, setIce] = useState('');
  const [busy, setBusy] = useState(false);
  const step = kyb?.step ?? me?.kybStep ?? 0;
  const next = async () => {
    setBusy(true);
    try {
      await api('/api/employer/kyb', { body: { legalName: legalName || undefined, ice: ice || undefined } });
      await mutate();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };
  if (!me) return null;
  return (
    <section className="w-full max-w-3xl mx-auto p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-lg">
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-md">
            <div className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center font-headline text-headline-md">{(me.businessName || me.name)[0]}</div>
            <div className="flex flex-col">
              <div className="flex items-center gap-gutter-xs"><span className="font-headline text-title-md">{me.businessName || me.name}</span>{me.kycStatus === 'VERIFIED' && <Icon name="verified" className="text-body-md text-light-secondary" />}</div>
              <span className="font-body text-label-sm text-light-on-surface-variant">{me.city} · ⭐ {me.rating ?? '—'} ({me.ratingCount}) · <span dir="ltr">+{me.phone}</span></span>
            </div>
          </div>
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">{me.tier[lang]}</span>
        </div>
        <p className="font-body text-label-sm text-light-on-surface-variant">{t('acc.stay_on_mowqf')}</p>
        {me.hasWallet && <span className="font-label text-label-sm text-light-primary">✓ {t('acc.wallet')}</span>}
      </div>

      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <div className="flex flex-col"><span className="font-headline text-title-md">{t('acc.biz_title')}</span><span className="font-body text-label-sm text-light-on-surface-variant">{t('acc.biz_sub')}</span></div>
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-primary font-mono text-mono-sm">{step} / 5</span>
        </div>
        <div className="grid grid-cols-5 gap-gutter-xs">{STEPS.map((_, i) => <div key={i} className={`h-1.5 rounded-full ${i < step ? 'bg-light-primary' : 'bg-light-surface-container'}`} />)}</div>
        <div className="flex flex-col gap-gutter-xs">
          {STEPS.map((s, i) => (
            <div key={s.api} className={`rounded-md p-gutter-sm flex items-center justify-between gap-gutter-sm ${i < step ? 'bg-light-surface-variant' : i === step ? 'bg-light-surface-container-low border border-light-primary' : 'bg-light-surface-container-low opacity-60'}`}>
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-primary">{i + 1}. {s[lang]} <span className="font-mono text-mono-sm">({s.api})</span></span>
                <span className="font-body text-label-sm text-light-on-surface-variant">{lang === 'ar' ? s.dAr : s.dFr}</span>
              </div>
              {i < step && <Icon name="check_circle" className="text-light-primary" fill />}
            </div>
          ))}
        </div>
        {step === 0 && (
          <div className="grid grid-cols-1 gap-gutter-xs">
            <input placeholder="Raison sociale (ex. Ferme Atlas SARL)" value={legalName} onChange={(e) => setLegalName(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm" dir="ltr" />
            <input placeholder="ICE (15 chiffres)" inputMode="numeric" value={ice} onChange={(e) => setIce(e.target.value.replace(/\D/g, '').slice(0, 15))} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm" dir="ltr" />
          </div>
        )}
        {step < 5 ? <Btn onClick={next} loading={busy} className="w-full">{t('acc.kyb_run')}: {STEPS[step].api}</Btn> : (
          <div className="rounded-md bg-light-surface-variant text-light-primary p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-md">{t('acc.kyb_done')}</span>
            <span className="font-mono text-mono-sm" dir="ltr">{kyb?.state?.accountId} · RIB {kyb?.state?.rib}</span>
          </div>
        )}
      </div>

      {me.isBusiness && (
        <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <h3 className="font-title text-title-md">{t('acc.team_title')}</h3>
          <div className="flex items-center justify-between py-gutter-xs border-b border-light-outline-variant"><span className="font-body text-body-md">{me.name}</span><span className="px-gutter-sm py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm">{t('acc.role_owner')}</span></div>
          <div className="flex items-center justify-between py-gutter-xs"><span className="font-body text-body-md">{lang === 'ar' ? 'رئيس الورش' : 'Chef de chantier'}</span><span className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container font-label text-label-sm">{t('acc.role_site')}</span></div>
        </div>
      )}
      <Btn variant="outline" onClick={async () => { await api('/api/auth/logout', { body: {} }); window.location.href = '/'; }}><Icon name="logout" />{t('common.logout')}</Btn>
    </section>
  );
}
