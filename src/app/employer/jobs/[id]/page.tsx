'use client';
// Job workspace: crew (applicants) · escrow (CIH ledger, cancel) · job day (check-in, done, release, dispute, rating).
import { use, useEffect, useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Feedback, Icon, OtpSheet, Pill, QrCode, Sheet, toast } from '@/components/ui';
import { StatusChip, useEmp } from '@/components/employer/shell';

type Tab = 'crew' | 'escrow' | 'day';

function useCountdown(target?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  if (!target) return '00:00:00';
  const s = Math.max(0, Math.floor((new Date(target).getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export default function JobWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, lang, me } = useEmp();
  const { data, mutate, error } = useApi<any>(`/api/employer/jobs/${id}`);
  const { data: pay } = useApi<any>('/api/employer/payments', 10000);
  const [tab, setTab] = useState<Tab | null>(null);
  const [fundSheet, setFundSheet] = useState(false);
  const [route, setRoute] = useState<'wallet' | 'pro' | 'link' | null>(null);
  const [otpFor, setOtpFor] = useState<'fund' | 'release' | null>(null);
  const [feedback, setFeedback] = useState<{ title: string; body: string; ref?: string; icon?: string; tone?: 'success' | 'info' | 'error' } | null>(null);
  const [qr, setQr] = useState(false);
  const [dispute, setDispute] = useState(false);
  const [dWorker, setDWorker] = useState('');
  const [dLine, setDLine] = useState('unfinished');
  const [dNote, setDNote] = useState('');
  const [cancelSheet, setCancelSheet] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const countdown = useCountdown(data?.job.releaseAt);

  const job = data?.job;
  useEffect(() => {
    if (job && !tab) setTab(job.status === 'OPEN' ? 'crew' : job.status === 'CANCELLED' ? 'escrow' : 'day');
  }, [job, tab]);
  if (error) return <p className="p-gutter-lg text-light-error">{error.message}</p>;
  if (!data) return <p className="p-gutter-lg font-body text-light-on-surface-variant">{t('common.loading')}</p>;

  const apps: any[] = data.applicants;
  const crew = apps.filter((a) => ['CONFIRMED', 'CHECKED_IN', 'DONE', 'PAID', 'DISPUTED', 'NO_SHOW'].includes(a.status) && (!a.isBackup || a.calledIn));
  const confirmedCount = apps.filter((a) => a.status === 'CONFIRMED').length;
  const applicants = apps.filter((a) => a.status !== 'DECLINED' && a.status !== 'CANCELLED');
  const backups = apps.filter((a) => a.isBackup && !a.calledIn);
  const arrived = crew.filter((a) => a.checkedInAt).length;
  const isOpen = job.status === 'OPEN';
  const funded = ['FUNDED', 'IN_PROGRESS', 'AWAITING_RELEASE', 'PAID', 'DISPUTED'].includes(job.status);
  const title = lang === 'ar' ? job.titleAr : job.titleFr;
  const fundRef = data.ledger.find((l: any) => l.type === 'FUND')?.cihRef;

  const act = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key);
    try {
      const r = await fn();
      if (ok) toast(ok);
      await mutate();
      return r;
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const setApplicant = (appId: string, action: string) => act(appId, () => api(`/api/employer/jobs/${id}/applicants/${appId}`, { body: { action } }));

  const confirmOtp = async (otp: string) => {
    if (otpFor === 'fund') {
      const r = await api(`/api/employer/jobs/${id}/fund`, { body: { route, otp } });
      setOtpFor(null);
      await mutate();
      setFeedback({ title: lang === 'ar' ? 'الخلصة محجوزة ف CIH' : 'Salaires bloqués chez CIH', body: (lang === 'ar' ? 'الخدامة دابا كيشوفو بلي خلصتهم مضمونة.' : 'Les ouvriers voient que leur salaire est garanti.') + (r.approved ? (lang === 'ar' ? ' (موافقة المسؤول فوق 10,000 درهم ✓)' : ' (approbation > 10 000 MAD ✓)') : ''), ref: r.references.join(' · '), icon: 'lock' });
      setTab('day');
    } else if (otpFor === 'release') {
      const r = await api(`/api/employer/jobs/${id}/release`, { body: { otp } });
      setOtpFor(null);
      await mutate();
      setFeedback({ title: lang === 'ar' ? 'تخلّص الطاقم بنجاح' : 'Équipe payée avec succès', body: lang === 'ar' ? `100% من الأجرة وصلات لمحفظة CIH ديال ${r.paid} خدام.` : `100 % du salaire versé sur ${r.paid} portefeuille(s) CIH.`, icon: 'payments' });
    }
  };

  const walletOk = pay?.account === 'wallet' && pay.balance >= job.total;
  const proOk = !!me?.baasAccountId;

  return (
    <section className="w-full max-w-3xl mx-auto p-gutter-lg lg:pt-gutter-xl flex flex-col gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <a href="/employer/jobs" className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container font-label text-label-sm"><Icon name={lang === 'ar' ? 'arrow_forward' : 'arrow_back'} className="text-title-md" />{t('common.back')}</a>
        <StatusChip status={job.status} />
      </div>

      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-md flex items-center gap-gutter-xs"><Icon name={job.icon} className="text-light-primary" />{title}</h1>
          <span className="font-headline text-title-md text-light-primary tabular-nums whitespace-nowrap">{mad(job.total)} MAD</span>
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant">{job.workersNeeded} {t('common.workers')} · {job.days} {t('common.days')} · {job.wagePerDay} {t('common.per_day')} · {job.startDate} {job.startTime}</p>
        <div className="flex flex-wrap gap-gutter-xs">
          {job.isBulk && <Pill className="bg-light-secondary-container text-light-on-secondary-container">👥 Bulk</Pill>}
          {job.backupCount > 0 && <Pill>{t('common.backup')} × {job.backupCount}</Pill>}
          {job.transport && <Pill>🚐 {lang === 'ar' ? 'نقل مرخّص' : 'Transport'}</Pill>}
          {job.feeCharged === 0 && <Pill className="bg-light-secondary-container text-light-on-secondary-container">{t('post.launch_zero')}</Pill>}
        </div>
        <details className="rounded-md bg-light-surface-container-low p-gutter-sm">
          <summary className="font-label text-label-sm text-light-primary cursor-pointer">{t('post.contract_card')}</summary>
          <p className="font-body text-body-md mt-gutter-xs">{data.card.summary}</p>
          {data.card.requirements.length > 0 && <p className="font-body text-label-sm text-light-on-surface-variant">{data.card.requirements.join(' · ')}</p>}
          {data.card.doneMeans && <p className="font-label text-label-sm text-light-primary">✅ {data.card.doneMeans}</p>}
          {job.descriptionLang === 'fr' && <p className="font-body text-label-sm text-light-secondary mt-gutter-xs" dir="rtl">🗣️ {data.cardDarija.summary}</p>}
        </details>
      </div>

      <div className="grid grid-cols-3 gap-gutter-xs bg-light-surface-container p-gutter-xs rounded-md">
        {(['crew', 'escrow', 'day'] as Tab[]).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`py-gutter-sm rounded-sm font-label text-label-sm ${tab === k ? 'bg-light-surface-container-lowest text-light-primary shadow-sm' : 'text-light-on-surface-variant'}`}>{t(`detail.tab_${k}`)}</button>
        ))}
      </div>

      {/* ---------------- CREW ---------------- */}
      {tab === 'crew' && (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-lg tabular-nums">{lang === 'ar' ? `${applicants.length} تقدّمو · ${isOpen ? confirmedCount : crew.length} مأكدين / ${job.workersNeeded} مطلوبين` : `${applicants.length} candidats · ${isOpen ? confirmedCount : crew.length} confirmés / ${job.workersNeeded} requis`}</span>
            {isOpen && job.isBulk && (
              <Btn size="sm" variant="secondary" loading={busy === 'auto'} onClick={() => act('auto', () => api(`/api/employer/jobs/${id}/autopick`, { body: {} }))} className="rounded-full"><Icon name="auto_fix_high" className="text-body-md" />{t('detail.autopick_btn')}</Btn>
            )}
          </div>
          <p className="font-body text-label-sm text-light-on-surface-variant">{t('detail.privacy_note')}</p>
          {!applicants.length && <p className="font-body text-body-md text-light-on-surface-variant rounded-md bg-light-surface-container-low p-gutter-md">{t('detail.no_applicants')}</p>}
          {applicants.map((a) => {
            const w = a.worker;
            return (
              <div key={a.applicationId} className={`rounded-md bg-light-surface-container-lowest border p-gutter-md flex items-center justify-between gap-gutter-sm ${a.status === 'CONFIRMED' ? 'border-light-primary' : 'border-light-outline-variant'}`}>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-gutter-xs flex-wrap">
                    <span className="font-title text-title-md">{w.name}</span>
                    <span className="px-gutter-xs py-0.5 rounded-sm bg-light-surface-variant text-light-primary font-label text-label-sm">{w.tier[lang]}</span>
                    {w.verified && <Icon name="verified" className="text-body-md text-light-secondary" />}
                    {w.isFavorite && <Icon name="favorite" className="text-body-md text-light-error" fill />}
                  </div>
                  <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">{w.rating ? `★ ${w.rating}` : (lang === 'ar' ? 'جديد' : 'Nouveau')} · {w.jobsDone} {lang === 'ar' ? 'خدمة' : 'missions'} · {w.onTimeRate}% · {w.distanceKm} {lang === 'ar' ? 'كلم' : 'km'}</span>
                  {a.phone && <a href={`tel:+${a.phone}`} className="font-mono text-mono-sm text-light-secondary" dir="ltr">+{a.phone}</a>}
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  {a.status === 'APPLIED' && isOpen && (
                    <>
                      <button type="button" onClick={() => setApplicant(a.applicationId, 'decline')} className="w-9 h-9 rounded-md bg-light-surface-container flex items-center justify-center" aria-label="decline"><Icon name="close" /></button>
                      <Btn size="sm" loading={busy === a.applicationId} disabled={confirmedCount >= job.workersNeeded} onClick={() => setApplicant(a.applicationId, 'confirm')}>{t('common.confirm')}</Btn>
                    </>
                  )}
                  {a.status === 'CONFIRMED' && isOpen && (
                    <>
                      <Pill className="bg-light-secondary-container text-light-on-secondary-container">{t('common.confirmed')}</Pill>
                      <button type="button" onClick={() => setApplicant(a.applicationId, 'unconfirm')} className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center" aria-label="undo"><Icon name="undo" className="text-body-md" /></button>
                    </>
                  )}
                  {!isOpen && <Pill className={a.isBackup && !a.calledIn ? 'bg-light-surface-container text-light-on-surface-variant' : 'bg-light-secondary-container text-light-on-secondary-container'}>{a.isBackup && !a.calledIn ? t('common.backup') : a.status === 'PAID' ? t('detail.paid_note') : a.status === 'NO_SHOW' ? '✗' : t('common.confirmed')}</Pill>}
                </div>
              </div>
            );
          })}
          {isOpen ? (
            <>
              {confirmedCount < job.workersNeeded && applicants.length > 0 && <p className="font-label text-label-sm text-light-secondary text-center">{t('detail.need_more', { n: job.workersNeeded - confirmedCount })}</p>}
              <Btn onClick={() => setFundSheet(true)} disabled={confirmedCount < job.workersNeeded} className="w-full"><Icon name="lock" className="text-title-md" />{t('detail.lock_cta')}</Btn>
              <button type="button" onClick={() => setCancelSheet(true)} className="font-label text-label-sm text-light-error text-center">{t('detail.cancel_job')}</button>
            </>
          ) : funded && <p className="font-label text-label-sm text-light-primary text-center">🔒 {t('detail.funded_note')}</p>}
        </div>
      )}

      {/* ---------------- ESCROW ---------------- */}
      {tab === 'escrow' && (
        <div className="flex flex-col gap-gutter-md">
          <div className={`rounded-lg p-gutter-lg flex flex-col gap-gutter-xs ${funded ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-surface-container-low text-light-on-surface-variant'}`}>
            <div className="flex items-center gap-gutter-xs"><Icon name={funded ? 'verified_user' : 'lock_open'} className="text-title-md" /><span className="font-headline text-title-md">{funded ? (lang === 'ar' ? 'الخلصة محجوزة ف CIH' : 'Salaires bloqués chez CIH') : t('detail.fund_first')}</span></div>
            {fundRef && <span className="font-mono text-mono-sm tabular-nums" dir="ltr">REF: {fundRef} · {job.fundedRoute}</span>}
          </div>
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md">{t('detail.ledger_title')}</h3>
            {!data.ledger.length && <p className="font-body text-body-md text-light-on-surface-variant py-gutter-sm">{lang === 'ar' ? 'مازال ما تحجزاتش الخلصة ف CIH.' : 'Pas encore de fonds bloqués chez CIH.'}</p>}
            <div className="flex flex-col divide-y divide-light-outline-variant">
              {data.ledger.map((l: any) => (
                <div key={l.id} className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg">{t(`ledger.${l.type}`)}{l.note && !['wallet', 'pro', 'link'].includes(l.note) ? ` · ${l.note}` : ''}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant truncate" dir="ltr">{new Date(l.createdAt).toLocaleString('fr-MA', { dateStyle: 'short', timeStyle: 'short' })}{l.cihRef ? ` · ${l.cihRef}` : ''}</span>
                  </div>
                  <span className={`font-headline text-title-md tabular-nums whitespace-nowrap ${l.type === 'FUND' ? 'text-light-primary' : l.type === 'REFUND' ? 'text-light-secondary' : 'text-light-on-surface'}`}>{l.type === 'FUND' ? '+' : '−'}{mad(l.amount, 2)}</span>
                </div>
              ))}
            </div>
          </div>
          {data.cancel && ['OPEN', 'FUNDED', 'IN_PROGRESS'].includes(job.status) && (
            <Btn variant="danger-soft" onClick={() => setCancelSheet(true)} className="w-full min-h-[44px]"><Icon name="cancel" className="text-title-md" />{t('detail.cancel_job')}</Btn>
          )}
        </div>
      )}

      {/* ---------------- JOB DAY ---------------- */}
      {tab === 'day' && (
        <div className="flex flex-col gap-gutter-md">
          {isOpen && <p className="rounded-md bg-light-surface-container-low p-gutter-md font-label text-label-lg text-light-secondary">🔒 {t('detail.fund_first')}</p>}
          {funded && (
            <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-headline text-title-md tabular-nums">{arrived} / {crew.length} {lang === 'ar' ? 'وصلو' : 'arrivés'}</span>
                <span className="font-body text-label-sm text-light-on-surface-variant">{t('detail.qr_hint')}</span>
              </div>
              <Btn size="sm" variant="secondary" onClick={() => setQr(true)}><Icon name="qr_code_2" className="text-title-md" />{t('detail.qr_btn')}</Btn>
            </div>
          )}
          {job.status === 'AWAITING_RELEASE' && (
            <div className="rounded-lg bg-light-primary-container text-light-on-primary-container p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <Icon name="timer" className="text-headline-md" />
                  <div className="flex flex-col"><span className="font-label text-label-sm">{t('detail.release_in')}</span><span className="font-mono text-headline-md text-light-on-primary tabular-nums" dir="ltr">{countdown}</span></div>
                </div>
                <button type="button" title="Demo: fast-forward" onClick={() => setOtpFor('release')} className="px-gutter-sm py-gutter-xs rounded-md bg-light-surface-container-lowest text-light-primary font-label text-label-sm">⏩</button>
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button type="button" onClick={() => setOtpFor('release')} className="min-h-[44px] rounded-md bg-light-surface-container-lowest text-light-primary font-label text-label-lg">{t('detail.pay_now')}</button>
                <button type="button" onClick={() => { setDWorker(crew[0]?.applicationId || ''); setDispute(true); }} className="min-h-[44px] rounded-md bg-light-error-container text-light-on-error-container font-label text-label-lg">{t('detail.report_btn')}</button>
              </div>
            </div>
          )}
          {job.status === 'DISPUTED' && <p className="rounded-md bg-light-error-container text-light-on-error-container p-gutter-md font-label text-label-lg">⚠️ {t('detail.disputed_note')}</p>}

          {funded && crew.map((a) => {
            const st = a.status;
            const line = st === 'PAID' ? `${t('detail.paid_note')} ${mad(a.paidAmount)} MAD` : st === 'NO_SHOW' ? (lang === 'ar' ? 'غائب' : 'Absent') : a.checkedInAt ? `${t('detail.arrived_at')} ${new Date(a.checkedInAt).toLocaleTimeString('fr-MA', { hour: '2-digit', minute: '2-digit' })} · ${a.checkinMethod}` : t('detail.on_way');
            return (
              <div key={a.applicationId} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col">
                  <span className="font-title text-title-md">{a.worker.name}{a.calledIn ? ` · ${t('detail.called_in')}` : ''}</span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">{line}</span>
                </div>
                {st === 'CONFIRMED' && ['FUNDED', 'IN_PROGRESS'].includes(job.status) ? (
                  <button type="button" onClick={() => act(a.applicationId, () => api(`/api/employer/jobs/${id}/no-show`, { body: { applicationId: a.applicationId } }), backups.length ? (lang === 'ar' ? 'تعيّط للبديل ✓' : 'Secours appelé ✓') : undefined)} className="px-gutter-sm py-gutter-xs rounded-md border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm">✗ {t('detail.mark_noshow')}</button>
                ) : (
                  <Pill className={st === 'PAID' ? 'bg-light-primary text-light-on-primary' : st === 'DISPUTED' || st === 'NO_SHOW' ? 'bg-light-error-container text-light-on-error-container' : a.checkedInAt ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-surface-container text-light-on-surface-variant'}>
                    {st === 'PAID' ? '✓ CIH' : st === 'DISPUTED' ? '⚠️' : st === 'NO_SHOW' ? '✗' : a.checkedInAt ? t('detail.present') : t('detail.on_way')}
                  </Pill>
                )}
              </div>
            );
          })}
          {backups.length > 0 && funded && <p className="font-label text-label-sm text-light-on-surface-variant">{t('common.backup')}: {backups.map((b) => b.worker.name).join('، ')}</p>}

          {['FUNDED', 'IN_PROGRESS'].includes(job.status) && (
            <Btn onClick={() => act('done', () => api(`/api/employer/jobs/${id}/done`, { body: {} }))} loading={busy === 'done'} className="w-full"><Icon name="task_alt" className="text-title-md" />{t('detail.all_done_btn')}</Btn>
          )}

          {['PAID', 'DISPUTED'].includes(job.status) && (
            <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-title-md">{t('detail.rate_title')}</h3>
                <button type="button" onClick={() => act('rate5', async () => { for (const a of crew.filter((x) => x.status === 'PAID')) await api(`/api/employer/jobs/${id}/rate`, { body: { applicationId: a.applicationId, stars: 5 } }); })} className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">{t('detail.rate_all_5')}</button>
              </div>
              {crew.filter((a) => a.status === 'PAID').map((a) => (
                <div key={a.applicationId} className="flex items-center justify-between py-gutter-xs border-b border-light-outline-variant last:border-b-0">
                  <span className="font-label text-label-lg">{a.worker.name}</span>
                  <div className="flex items-center gap-gutter-xs">
                    <div className="flex" dir="ltr">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button key={s} type="button" onClick={() => act(`r${a.applicationId}`, () => api(`/api/employer/jobs/${id}/rate`, { body: { applicationId: a.applicationId, stars: s } }))} className={`text-title-md px-0.5 ${(a.stars || 0) >= s ? 'text-light-primary' : 'text-light-outline-variant'}`}>★</button>
                      ))}
                    </div>
                    <button type="button" onClick={() => act(`f${a.applicationId}`, () => api(`/api/employer/jobs/${id}/rate`, { body: { applicationId: a.applicationId, stars: a.stars || 5, favorite: !a.worker.isFavorite } }))} className={`w-9 h-9 rounded-full flex items-center justify-center ${a.worker.isFavorite ? 'bg-light-error-container text-light-error' : 'bg-light-surface-container text-light-on-surface-variant'}`}>
                      <Icon name="favorite" className="text-title-md" fill={a.worker.isFavorite} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- Sheets ---------------- */}
      <Sheet open={fundSheet} onClose={() => setFundSheet(false)} title={t('fund.title')}>
        <div className="rounded-md bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between"><span className="font-body text-body-md text-light-on-surface-variant">{t('fund.to_lock')}</span><span className="font-display text-headline-md text-light-primary tabular-nums">{mad(job.total)} MAD</span></div>
          <span className="font-label text-label-sm text-light-primary">{t('common.worker_full')}</span>
        </div>
        <span className="font-label text-label-lg">{t('fund.choose_route')}</span>
        {[
          { id: 'wallet' as const, icon: 'account_balance_wallet', title: t('fund.route_wallet'), sub: `${pay?.account === 'wallet' ? `${mad(pay.balance, 2)} MAD · ` : ''}${lang === 'ar' ? 'الحد الأقصى 5,000 درهم' : 'Plafond 5 000 MAD'} · WalletToMerchant`, ok: walletOk, why: t('fund.wallet_low') },
          { id: 'pro' as const, icon: 'domain', title: t('fund.route_pro'), sub: t('fund.route_pro_sub'), ok: proOk, why: t('fund.pro_needed') },
          { id: 'link' as const, icon: 'link', title: t('fund.route_link'), sub: t('fund.route_link_sub'), ok: true, why: '' },
        ].map((r) => (
          <button key={r.id} type="button" disabled={!r.ok} onClick={() => { setRoute(r.id); setFundSheet(false); setOtpFor('fund'); }}
            className={`p-gutter-md rounded-md border flex items-center justify-between text-start disabled:opacity-45 ${r.ok && (r.id === 'pro' ? proOk : r.id === 'wallet') ? 'border-2 border-light-primary' : 'border-light-outline-variant'}`}>
            <div className="flex flex-col"><span className="font-label text-label-lg">{r.title}</span><span className="font-body text-label-sm text-light-on-surface-variant">{r.ok ? r.sub : r.why}</span></div>
            <Icon name={r.icon} className="text-light-primary" />
          </button>
        ))}
      </Sheet>

      <OtpSheet open={!!otpFor} onClose={() => setOtpFor(null)} title={otpFor === 'fund' ? (lang === 'ar' ? 'تأكيد الحجز بالـ OTP' : 'Confirmer le blocage (OTP)') : (lang === 'ar' ? 'تأكيد الخلصة بالـ OTP' : 'Confirmer le paiement (OTP)')}
        desc={lang === 'ar' ? 'دخل الكود المرسل لتيليفونك لتأكيد العملية مع CIH.' : 'Saisissez le code reçu pour confirmer avec CIH.'} hint={t('otp.hint')} confirmLabel={t('otp.confirm')} onConfirm={confirmOtp} />

      <Sheet open={qr} onClose={() => setQr(false)} title={t('qr.title')}>
        <div className="flex flex-col items-center gap-gutter-md">
          <div className="p-gutter-lg rounded-lg border-2 border-light-primary bg-white"><QrCode value={`MOWQF:${job.id}:${data.checkinCode}`} /></div>
          <span className="font-mono text-headline-md tracking-[0.3em] text-light-primary" dir="ltr">{data.checkinCode}</span>
          <span className="font-body text-label-sm text-light-on-surface-variant text-center">{lang === 'ar' ? 'الخدام كيسكاني الكود ولا كيكتبو فالتيليفون ديالو' : "L'ouvrier scanne le QR ou saisit le code"}</span>
        </div>
      </Sheet>

      <Sheet open={dispute} onClose={() => setDispute(false)} title={t('dispute.title')} tone="error">
        <div className="rounded-md bg-light-secondary-container text-light-on-secondary-container p-gutter-sm font-label text-label-sm">{t('dispute.hold_note')}</div>
        <select value={dWorker} onChange={(e) => setDWorker(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-md p-gutter-sm">
          {crew.filter((a) => a.status === 'DONE').map((a) => <option key={a.applicationId} value={a.applicationId}>{a.worker.name}</option>)}
        </select>
        <select value={dLine} onChange={(e) => setDLine(e.target.value)} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-md p-gutter-sm">
          <option value="unfinished">{lang === 'ar' ? 'الخدمة ما كملاتش حسب بطاقة العقد' : 'Travail non conforme à la carte contrat'}</option>
          <option value="late">{lang === 'ar' ? 'تأخير كبير أو خروج قبل الوقت' : 'Retard important ou départ anticipé'}</option>
          <option value="damage">{lang === 'ar' ? 'ضرر أو مشكل فالسلامة' : 'Dégâts ou problème de sécurité'}</option>
        </select>
        {data.card.doneMeans && <p className="font-label text-label-sm text-light-primary">✅ {data.card.doneMeans}</p>}
        <textarea rows={2} value={dNote} onChange={(e) => setDNote(e.target.value)} placeholder={lang === 'ar' ? 'شنو وقع بالضبط...' : 'Que s’est-il passé…'} className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-body text-body-md p-gutter-sm" />
        <Btn variant="danger" loading={busy === 'dispute'} className="w-full" onClick={async () => {
          await act('dispute', () => api(`/api/employer/jobs/${id}/dispute`, { body: { applicationId: dWorker, reason: dLine, note: dNote } }));
          setDispute(false);
          setFeedback({ title: lang === 'ar' ? 'تم تسجيل البلاغ' : 'Signalement enregistré', body: lang === 'ar' ? 'خبير غادي يتصل بيك ف أقل من 24 ساعة. باقي الخدامة غادي يتخلّصو فالوقت.' : 'Un expert vous appelle sous 24 h. Les autres ouvriers sont payés à temps.', icon: 'support_agent', tone: 'info' });
        }}>{t('dispute.submit')}</Btn>
      </Sheet>

      <Sheet open={cancelSheet} onClose={() => setCancelSheet(false)} title={t('cancel.title')}>
        {data.cancel && (
          <div className="rounded-md bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-error">{!data.cancel.funded ? t('cancel.not_funded') : data.cancel.rule === 'ON_SITE' ? t('cancel.onsite') : data.cancel.rule === 'LATE' ? t('cancel.late') : t('cancel.free')}</span>
            <div className="flex items-center justify-between pt-gutter-xs"><span className="font-body text-body-md">{t('cancel.fee_label')}</span><span className="font-headline text-title-md text-light-error tabular-nums">{mad(data.cancel.feeTotal, 2)} MAD</span></div>
            {data.cancel.affectedWorkers > 0 && <span className="font-body text-label-sm text-light-on-surface-variant">{data.cancel.affectedWorkers} × {mad(data.cancel.compPerWorker, 2)} MAD → {lang === 'ar' ? 'الخدام' : 'ouvrier'} · 20% Mowqf</span>}
            <div className="flex items-center justify-between"><span className="font-body text-body-md">{t('cancel.refund_label')}</span><span className="font-headline text-title-md text-light-primary tabular-nums">{mad(data.cancel.refund, 2)} MAD</span></div>
          </div>
        )}
        <Btn variant="danger" loading={busy === 'cancel'} className="w-full" onClick={async () => {
          const r = await act('cancel', () => api(`/api/employer/jobs/${id}/cancel`, { body: {} }));
          setCancelSheet(false);
          if (r) setFeedback({ title: lang === 'ar' ? 'تم إلغاء الخدمة' : 'Mission annulée', body: lang === 'ar' ? 'رجع الباقي لحسابك وتخلّص تعويض الحضور أوتوماتيكياً.' : 'Le solde est remboursé et l’indemnité versée automatiquement.', icon: 'cancel', tone: 'info' });
        }}>{t('cancel.confirm')}</Btn>
      </Sheet>

      <Feedback open={!!feedback} title={feedback?.title || ''} body={feedback?.body || ''} refId={feedback?.ref} icon={feedback?.icon} tone={feedback?.tone} doneLabel={t('common.continue')} onDone={() => setFeedback(null)} />
    </section>
  );
}
