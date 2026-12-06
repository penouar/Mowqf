'use client';
// Shared UI primitives, styled with the Stitch design tokens.
import { ReactNode, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { speak } from '@/lib/speech';
import { toSvg, fromSvg, MAP_W, MAP_H } from '@/lib/geo';
import { api, useApi } from '@/lib/client';

export function Icon({ name, className = '', fill = false }: { name: string; className?: string; fill?: boolean }) {
  return <span className={`material-symbols-outlined ${fill ? 'icon-fill' : ''} ${className}`} aria-hidden="true">{name}</span>;
}

// Mowqf app icon (navy rounded square with the M + orange check).
export function BrandMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return <img src={size > 96 ? "/brand/icon-512.png" : "/brand/icon-192.png"} alt="Mowqf" width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 select-none ${className}`} draggable={false} />;
}

// Partner lockup: "Powered by" + official CIH Bank logo, always on a white pill so the logo keeps its colours.
export function PoweredByCih({ size = 'md', label = 'Powered by', className = '' }: { size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }) {
  const h = size === 'sm' ? 14 : size === 'lg' ? 26 : 18;
  return (
    <span dir="ltr" className={`inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant ${size === 'lg' ? 'px-gutter-md py-gutter-sm' : 'px-gutter-sm py-gutter-xs'} ${className}`}>
      <span className={`font-label ${size === 'lg' ? 'text-label-lg' : 'text-label-sm'} text-light-on-surface-variant whitespace-nowrap`}>{label}</span>
      <img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: h, width: 'auto' }} draggable={false} />
    </span>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'tonal' | 'danger' | 'danger-soft' | 'outline' | 'ghost';
const VARIANTS: Record<BtnVariant, string> = {
  primary: 'bg-light-primary text-light-on-primary hover:bg-light-primary-container',
  secondary: 'bg-light-secondary text-light-on-secondary hover:opacity-95',
  tonal: 'bg-light-surface-variant text-light-primary border border-light-primary',
  danger: 'bg-light-error text-light-on-error',
  'danger-soft': 'bg-light-error-container text-light-on-error-container',
  outline: 'bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-variant',
  ghost: 'bg-transparent text-light-primary',
};

export function Btn({ children, variant = 'primary', loading, className = '', size = 'md', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; loading?: boolean; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'px-gutter-md py-gutter-xs text-label-sm rounded-md', md: 'min-h-[48px] px-gutter-xl py-gutter-md text-label-lg rounded-md', lg: 'min-h-[56px] px-gutter-xl py-gutter-md text-title-md rounded-md font-headline' };
  return (
    <button type="button" {...rest} disabled={rest.disabled || loading}
      className={`inline-flex items-center justify-center gap-gutter-sm font-label transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${VARIANTS[variant]} ${className}`}>
      {loading ? <Icon name="progress_activity" className="animate-spin" /> : null}
      {children}
    </button>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md ${onClick ? 'cursor-pointer hover:bg-light-surface-container-low' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function Pill({ children, className = 'bg-light-surface-variant text-light-primary' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${className}`}>{children}</span>;
}

export function Sheet({ open, onClose, title, children, tone }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; tone?: 'error' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-light-on-surface/50 flex items-end md:items-center justify-center md:p-gutter-xl" onClick={onClose}>
      <div className="w-full max-w-md md:max-w-lg rounded-t-xl md:rounded-xl bg-light-surface-container-lowest p-gutter-xl flex flex-col gap-gutter-md animate-rise max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className={`font-headline text-headline-md ${tone === 'error' ? 'text-light-error' : 'text-light-on-surface'}`}>{title}</h2>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-light-surface-container flex items-center justify-center shrink-0" aria-label="close">
            <Icon name="close" className="text-title-md" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** 6-box OTP sheet (sandbox code 123456 prefilled for the demo, editable). */
export function OtpSheet({ open, onClose, title, desc, hint, confirmLabel, onConfirm }: { open: boolean; onClose: () => void; title: string; desc: string; hint: string; confirmLabel: string; onConfirm: (otp: string) => Promise<void> }) {
  const [digits, setDigits] = useState(['1', '2', '3', '4', '5', '6']);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { if (open) { setErr(null); setDigits(['1', '2', '3', '4', '5', '6']); } }, [open]);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onConfirm(digits.join(''));
    } catch (e: any) {
      setErr(e.message);
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="font-body text-body-md text-light-on-surface-variant">{desc}</p>
      <div className={`grid grid-cols-6 gap-gutter-xs ${shake ? 'animate-shake' : ''}`} dir="ltr">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { refs.current[i] = el; }} inputMode="numeric" maxLength={1} value={d}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(-1); const next = [...digits]; next[i] = v; setDigits(next); if (v && i < 5) refs.current[i + 1]?.focus(); }}
            className="h-12 text-center rounded-md border border-light-outline-variant bg-light-surface-container-low font-mono text-headline-md" />
        ))}
      </div>
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-mono text-mono-sm text-light-secondary">{hint}</span>
        {err && <span className="font-label text-label-sm text-light-error">{err}</span>}
      </div>
      <Btn onClick={submit} loading={busy} className="w-full">{confirmLabel}</Btn>
    </Sheet>
  );
}

export function Feedback({ open, icon = 'check_circle', title, body, refId, doneLabel, onDone, tone = 'success' }: { open: boolean; icon?: string; title: string; body: string; refId?: string | null; doneLabel: string; onDone: () => void; tone?: 'success' | 'info' | 'error' }) {
  if (!open) return null;
  const circle = tone === 'error' ? 'bg-light-error-container text-light-on-error-container' : tone === 'info' ? 'bg-light-secondary-container text-light-on-secondary-container' : 'bg-light-primary text-light-on-primary';
  return (
    <div className="fixed inset-0 z-[60] bg-light-surface flex flex-col items-center justify-center p-gutter-xl text-center gap-gutter-lg">
      <div className={`w-20 h-20 rounded-full flex items-center justify-center animate-pop ${circle}`}><Icon name={icon} className="text-display-lg" fill /></div>
      <div className="flex flex-col gap-gutter-sm max-w-xs">
        <h2 className="font-headline text-headline-lg text-light-on-surface">{title}</h2>
        <p className="font-body text-body-lg text-light-on-surface-variant">{body}</p>
        {refId ? <span className="font-mono text-mono-sm text-light-secondary" dir="ltr">REF: {refId}</span> : null}
      </div>
      <Btn onClick={onDone} className="w-full max-w-xs">{doneLabel}</Btn>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
type ToastMsg = { id: number; text: string; tone: 'ok' | 'error' };
let pushToast: (t: Omit<ToastMsg, 'id'>) => void = () => {};
export const toast = (text: string, tone: 'ok' | 'error' = 'ok') => pushToast({ text, tone });
export function Toaster() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x, { ...t, id }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800);
    };
  }, []);
  return (
    <div className="fixed top-16 inset-x-0 z-[70] flex flex-col items-center gap-gutter-xs pointer-events-none px-gutter-lg">
      {items.map((t) => (
        <div key={t.id} className={`max-w-md w-full rounded-md px-gutter-lg py-gutter-md font-label text-label-lg shadow-lg animate-rise ${t.tone === 'error' ? 'bg-light-error text-light-on-error' : 'bg-light-inverse-surface text-light-inverse-on-surface'}`}>{t.text}</div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Voice button
// ---------------------------------------------------------------------------
export function SpeakBtn({ text, audioKey, size = 'md', className = '' }: { text: string; audioKey?: string; size?: 'md' | 'lg'; className?: string }) {
  const s = size === 'lg' ? 'w-12 h-12 text-headline-lg' : 'w-11 h-11 text-headline-md';
  return (
    <button type="button" aria-label="قرا بصوت عالي" onClick={(e) => { e.stopPropagation(); speak(text, audioKey); }}
      className={`inline-flex items-center justify-center rounded-full bg-light-surface-container text-light-primary border border-light-outline-variant shrink-0 active:scale-95 ${s} ${className}`}>
      <Icon name="volume_up" />
    </button>
  );
}

// ---------------------------------------------------------------------------
// CIH chip: shows the last real calls made to the CIH layer
// ---------------------------------------------------------------------------
export function CihChip({ tone = 'tonal' }: { tone?: 'tonal' | 'plain' }) {
  const [open, setOpen] = useState(false);
  const { data } = useApi<any[]>(open ? '/api/cih/last' : null, 2000);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        aria-label="CIH Bank · API log"
        className={`inline-flex items-center gap-gutter-xs px-gutter-md h-9 rounded-full bg-light-surface-container-lowest border ${tone === 'tonal' ? 'border-light-secondary' : 'border-light-outline-variant'}`}>
        <img src="/brand/cih-bank.png" alt="CIH Bank" style={{ height: 15, width: 'auto' }} draggable={false} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="CIH API · live">
        <div className="flex flex-col gap-gutter-sm" dir="ltr">
          {!data?.length && <p className="font-mono text-mono-sm text-light-on-surface-variant">No call yet.</p>}
          {data?.map((c) => (
            <details key={c.id} className="rounded-md bg-light-surface-container-low p-gutter-sm font-mono text-mono-sm">
              <summary className="cursor-pointer flex flex-col gap-0.5">
                <span className="text-light-primary font-bold">{c.service}</span>
                <span className={c.status < 400 ? 'text-light-secondary' : 'text-light-error'}>{c.status} · {c.method} {c.path.slice(0, 70)}</span>
              </summary>
              <pre className="whitespace-pre-wrap break-all text-light-on-surface-variant mt-1">{JSON.stringify(JSON.parse(c.response), null, 1).slice(0, 900)}</pre>
            </details>
          ))}
          <a href="/admin" className="font-label text-label-sm text-light-secondary underline">Full log → /admin</a>
        </div>
      </Sheet>
    </>
  );
}

// ---------------------------------------------------------------------------
// Map (the design's SVG map, mapped onto real coordinates)
// ---------------------------------------------------------------------------
type LatLng = { lat: number; lng: number };
export function MapSvg({ work, pickup, onPick, mode, labels, heightClass = 'h-44' }: { work: LatLng; pickup: LatLng; onPick?: (p: LatLng) => void; mode?: 'work' | 'pickup'; labels?: { work: string; pickup: string }; heightClass?: string }) {
  const w = toSvg(work.lat, work.lng);
  const p = toSvg(pickup.lat, pickup.lng);
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    onPick(fromSvg(((e.clientX - r.left) / r.width) * MAP_W, ((e.clientY - r.top) / r.height) * MAP_H));
  };
  return (
    <div onClick={click} className={`relative w-full ${heightClass} rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-low ${onPick ? 'cursor-crosshair' : ''}`}>
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" className="w-full h-full">
        <rect width="360" height="180" fill="#E8ECF3" />
        <path d="M0 50 Q 120 40 360 75" stroke="#FFFFFF" strokeWidth="6" fill="none" />
        <path d="M0 130 Q 180 115 360 140" stroke="#FFFFFF" strokeWidth="5" fill="none" />
        <path d="M90 0 L 115 180" stroke="#FFFFFF" strokeWidth="5" fill="none" />
        <path d="M245 0 L 220 180" stroke="#FFFFFF" strokeWidth="6" fill="none" />
        {[{ t: 'المعاريف', ...toSvg(33.585, -7.635) }, { t: 'سيدي معروف', ...toSvg(33.53, -7.64) }, { t: 'بوسكورة', ...toSvg(33.47, -7.65) }, { t: 'برشيد', ...toSvg(33.27, -7.58) }, { t: 'عين السبع', ...toSvg(33.6, -7.53) }].map((d) => (
          <text key={d.t} x={d.x + 8} y={d.y + 4} fill="#737B8E" fontSize="10" fontFamily="Noto Sans Arabic">{d.t}</text>
        ))}
        <path d={`M${p.x} ${p.y} Q ${(p.x + w.x) / 2} ${Math.min(p.y, w.y) - 20} ${w.x} ${w.y}`} stroke="#13213F" strokeWidth="2.5" strokeDasharray="5 3" fill="none" />
        <g transform={`translate(${w.x}, ${w.y})`}><circle r="14" fill="#13213F" fillOpacity={mode === 'work' ? 0.3 : 0.18} /><circle r="7" fill="#13213F" stroke="#FFFFFF" strokeWidth="2" /></g>
        <g transform={`translate(${p.x}, ${p.y})`}><circle r="12" fill="#F08A1A" fillOpacity={mode === 'pickup' ? 0.3 : 0.18} /><circle r="6" fill="#F08A1A" stroke="#FFFFFF" strokeWidth="2" /></g>
      </svg>
      {labels && (
        <>
          <div style={{ left: `${(w.x / MAP_W) * 100}%`, top: `${(w.y / MAP_H) * 100}%` }} className="absolute -translate-x-1/2 -translate-y-[150%] px-1.5 py-0.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap pointer-events-none">{labels.work}</div>
          <div style={{ left: `${(p.x / MAP_W) * 100}%`, top: `${(p.y / MAP_H) * 100}%` }} className="absolute -translate-x-1/2 translate-y-[40%] px-1.5 py-0.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm whitespace-nowrap pointer-events-none">{labels.pickup}</div>
        </>
      )}
    </div>
  );
}

export function QrCode({ value, size = 208 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => { QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#141B2B', light: '#FFFFFF' } }).then(setSrc); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt="QR" /> : <div style={{ width: size, height: size }} />;
}

// ---------------------------------------------------------------------------
// Demo account switcher
// ---------------------------------------------------------------------------
export function DemoSwitcher({ open, onClose, role, lang = 'ar' }: { open: boolean; onClose: () => void; role?: 'WORKER' | 'EMPLOYER'; lang?: 'ar' | 'fr' }) {
  const { data } = useApi<any[]>(open ? '/api/auth/demo' : null, 0);
  const [busy, setBusy] = useState<string | null>(null);
  const pick = async (u: any) => {
    setBusy(u.id);
    await api('/api/auth/demo', { body: { userId: u.id } });
    window.location.href = u.role === 'WORKER' ? '/worker' : '/employer';
  };
  const list = (data || []).filter((u) => !role || u.role === role);
  const employers = list.filter((u) => u.role === 'EMPLOYER');
  const workers = list.filter((u) => u.role === 'WORKER');
  return (
    <Sheet open={open} onClose={onClose} title={lang === 'ar' ? 'بدّل الحساب التجريبي' : 'Changer de profil démo'}>
      {[{ t: lang === 'ar' ? 'المشغلين' : 'Employeurs', l: employers }, { t: lang === 'ar' ? 'الخدامة' : 'Ouvriers', l: workers.slice(0, 8) }].filter((g) => g.l.length).map((g) => (
        <div key={g.t} className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">{g.t}</span>
          {g.l.map((u: any) => (
            <button key={u.id} type="button" onClick={() => pick(u)} className="p-gutter-md rounded-md border border-light-outline-variant text-start flex items-center justify-between hover:bg-light-surface-container-low">
              <span className="font-label text-label-lg">{u.role === 'WORKER' ? '👷 ' : u.isBusiness ? '🏢 ' : '🏠 '}{u.businessName || u.name}{u.rating ? ` · ⭐ ${u.rating}` : ''}</span>
              {busy === u.id ? <Icon name="progress_activity" className="animate-spin" /> : <Icon name={u.role === 'WORKER' ? 'engineering' : u.isBusiness ? 'domain' : 'person'} className="text-light-primary" />}
            </button>
          ))}
        </div>
      ))}
      <div className="grid grid-cols-2 gap-gutter-sm">
        <a href="/onboarding" className="p-gutter-md rounded-md bg-light-surface-container text-center font-label text-label-lg">🆕 {lang === 'ar' ? 'حساب جديد' : 'Nouveau compte'}</a>
        <a href="/" onClick={async (e) => { e.preventDefault(); await api('/api/auth/logout', { body: {} }); window.location.href = '/'; }} className="p-gutter-md rounded-md bg-light-surface-container text-center font-label text-label-lg">↩︎ {lang === 'ar' ? 'خروج' : 'Déconnexion'}</a>
      </div>
    </Sheet>
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="rounded-md bg-light-surface-container-low p-gutter-sm flex flex-col gap-gutter-xs">
      <span className="font-label text-label-sm text-light-on-surface-variant">{label}</span>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} className="w-10 h-10 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center font-headline text-title-md">−</button>
        <span className="font-headline text-headline-md tabular-nums">{value}</span>
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="w-10 h-10 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center font-headline text-title-md">+</button>
      </div>
    </div>
  );
}
