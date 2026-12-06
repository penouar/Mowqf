'use client';
import { useState } from 'react';
import { api, mad, useApi } from '@/lib/client';
import { Btn, Icon, OtpSheet, Sheet, SpeakBtn, toast } from '@/components/ui';

const TX_LABEL: Record<string, { t: string; i: string }> = {
  MW: { t: 'خلصة من موقف', i: 'payments' }, GAB: { t: 'سحب من الكيشي', i: 'atm' }, CO: { t: 'سحب عند الوكيل', i: 'storefront' },
  VIR: { t: 'تحويل للحساب البنكي', i: 'account_balance' }, TM: { t: 'خلصة', i: 'shopping_bag' }, CI: { t: 'إيداع', i: 'add_card' },
};

export default function Money() {
  const { data, mutate } = useApi<any>('/api/worker/money', 4000);
  const [amount, setAmount] = useState(200);
  const [otpFor, setOtpFor] = useState<null | 'atm' | 'cashout' | 'transfer'>(null);
  const [atmCode, setAtmCode] = useState<string | null>(null);
  const [ribSheet, setRibSheet] = useState(false);
  const [rib, setRib] = useState('');
  if (!data) return <p className="font-body text-light-on-surface-variant">كيتحمّل…</p>;
  const tier = data.tier;
  const progress = tier?.next ? Math.min(100, Math.round((data.points / tier.next) * 100)) : 100;
  const amounts = [100, 200, 500, Math.floor(Math.max(0, data.balance - 3))];
  const run = async (otp: string) => {
    const r = await api(`/api/worker/money/${otpFor}`, { body: { amount, otp } });
    if (otpFor === 'atm') setAtmCode(r.reference);
    else toast(otpFor === 'cashout' ? `✓ سير عند وكيل CIH · REF ${r.reference}` : `✓ تحوّلات ${amount} درهم للحساب ديالك`);
    setOtpFor(null);
    mutate();
  };
  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col gap-gutter-md">
      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface-variant"><img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: 16, width: 'auto' }} />الرصيد ({data.level || 'N2'})</span>
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm">{tier?.ar}{tier?.next ? ` · ${tier.next - data.points} نقطة للمستوى الجاي` : ''}</span>
        </div>
        <div className="flex items-center justify-between">
          <p className="font-display text-display-lg text-light-primary tabular-nums">{mad(data.balance, 2)} درهم</p>
          <SpeakBtn text={`عندك ${mad(data.balance)} درهم فحساب سي إي إتش ديالك`} />
        </div>
        <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden"><div className="h-full bg-light-primary rounded-full" style={{ width: `${progress}%` }} /></div>
      </section>

      <section className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-md flex items-center gap-gutter-xs"><Icon name="atm" className="text-light-secondary" />سحب من الكيشي بلا كارطة</h2>
          <span className="font-label text-label-sm text-light-on-surface-variant">رسوم CIH: 3 درهم</span>
        </div>
        <div className="grid grid-cols-4 gap-gutter-xs">
          {amounts.map((a, i) => (
            <button key={i} type="button" disabled={a <= 0} onClick={() => setAmount(a)} className={`py-gutter-sm rounded-md font-label text-label-lg tabular-nums disabled:opacity-40 ${amount === a ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface-container'}`}>{i === 3 ? 'الكل' : a}</button>
          ))}
        </div>
        <Btn size="lg" variant="secondary" className="w-full" disabled={amount + 3 > data.balance} onClick={() => setOtpFor('atm')}>توليد كود السحب · {amount} درهم</Btn>
        {atmCode && (
          <div className="rounded-md bg-light-surface-variant text-light-primary p-gutter-md text-center animate-rise">
            <p className="font-label text-label-sm">كود السحب CIH Express (صالح 30 دقيقة)</p>
            <p dir="ltr" className="font-mono text-headline-md tracking-widest tabular-nums break-all">{atmCode}</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-gutter-sm">
          <Btn variant="outline" disabled={amount > data.balance} onClick={() => setOtpFor('cashout')}><Icon name="storefront" />عند الوكيل</Btn>
          <Btn variant="outline" onClick={() => (data.rib ? setOtpFor('transfer') : setRibSheet(true))}><Icon name="account_balance" />لحسابي البنكي</Btn>
        </div>
      </section>

      {data.income && (
        <section className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-headline text-title-md">هادي حجة ديال المدخول ديالك</h3>
              <p className="font-body text-label-sm text-light-on-surface-variant tabular-nums">{data.income.payments} خلصة · {mad(data.income.total)} درهم مجموع · {data.income.months} شهور</p>
            </div>
            <Icon name="verified" className="text-headline-lg text-light-primary" fill />
          </div>
          <div className="grid grid-cols-3 gap-gutter-xs text-center">
            <div className="rounded-md bg-light-surface-container-lowest p-gutter-sm"><p className="font-headline text-title-md tabular-nums">{mad(data.income.averagePerMonth)}</p><p className="font-label text-label-sm text-light-on-surface-variant">درهم/شهر</p></div>
            <div className="rounded-md bg-light-surface-container-lowest p-gutter-sm"><p className="font-headline text-title-md tabular-nums">{data.income.jobsDone}</p><p className="font-label text-label-sm text-light-on-surface-variant">خدمة</p></div>
            <div className="rounded-md bg-light-surface-container-lowest p-gutter-sm"><p className="font-headline text-title-md tabular-nums">{data.income.rating ?? '—'}</p><p className="font-label text-label-sm text-light-on-surface-variant">⭐</p></div>
          </div>
          <p className="font-body text-label-sm text-light-secondary">ربط حساب CIH ديالك باش البنك يقدر يعرض عليك منتوجات (CIH هو اللي كيقرر، ماشي موقف).</p>
        </section>
      )}

      <section className="flex flex-col gap-gutter-xs">
        <h3 className="font-headline text-title-md">آخر العمليات</h3>
        {data.history.map((h: any, i: number) => {
          const l = TX_LABEL[h.type] || { t: h.type, i: 'receipt' };
          return (
            <div key={i} className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm"><Icon name={l.i} className={h.sign === '+' ? 'text-light-primary' : 'text-light-on-surface-variant'} /><div className="flex flex-col"><span className="font-label text-label-lg">{l.t}</span><span className="font-mono text-mono-sm text-light-on-surface-variant" dir="ltr">{new Date(h.date).toLocaleDateString('fr-MA')}</span></div></div>
              <span className={`font-headline text-title-md tabular-nums ${h.sign === '+' ? 'text-light-primary' : ''}`} dir="ltr">{h.sign}{mad(h.amount)}</span>
            </div>
          );
        })}
      </section>

      <OtpSheet open={!!otpFor} onClose={() => setOtpFor(null)} title="تأكيد بالكود" desc="دخل الكود اللي وصلك فالميساج" hint="OTP sandbox: 123456" confirmLabel="تأكيد" onConfirm={run} />
      <Sheet open={ribSheet} onClose={() => setRibSheet(false)} title="ربط حساب CIH ديالي">
        <p className="font-body text-label-sm text-light-on-surface-variant">كتب الـ RIB ديال الحساب البنكي (24 رقم). الخلصة ديالك تقدر تمشي ليه نيشان.</p>
        <input dir="ltr" inputMode="numeric" value={rib} onChange={(e) => setRib(e.target.value.replace(/\D/g, '').slice(0, 24))} placeholder="230780000012345678901234" className="rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono px-gutter-md py-gutter-sm" />
        <Btn className="w-full" disabled={rib.length !== 24} onClick={async () => { try { await api('/api/worker/money/link-rib', { body: { rib } }); setRibSheet(false); mutate(); toast('✓ تربط الحساب'); } catch (e: any) { toast(e.message, 'error'); } }}>ربط</Btn>
      </Sheet>
    </div>
  );
}
