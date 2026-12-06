// Business rules and reference data. Values marked HYPOTHESIS come from the team brief and
// must be validated; legal values are cited in docs/Mouqef_Final_Version.md section 19.

export const BULK_THRESHOLD = Number(process.env.BULK_THRESHOLD || process.env.NEXT_PUBLIC_BULK_THRESHOLD || 5);
/** all = 0 MAD Mowqf fee for everyone at launch, bulk = only bulk jobs free, none = charge normal fees */
export const LAUNCH_OFFER = (process.env.LAUNCH_OFFER || 'all') as 'all' | 'bulk' | 'none';
export const DISPUTE_WINDOW_MINUTES = Number(process.env.DISPUTE_WINDOW_MINUTES || 120);

export const SANDBOX_OTP = '123456';

/** Farm minimum wage (SMAG) per day since April 1, 2026 (le360.ma). */
export const SMAG_DAILY = 97.44;
/** Non-farm minimum wage (SMIG) per hour, as used in the Stitch design. TODO: verify current value before the pitch. */
export const SMIG_HOURLY = 17.92;

/** Add-ons (HYPOTHESIS). Backup: 25 MAD per standby worker, 20 to the worker + 5 to Mowqf. */
export const BACKUP_FEE = 25;
export const BACKUP_TO_WORKER = 20;
export const BACKUP_TO_MOWQF = 5;
/** Transport: price per worker per day (one round trip), licensed partners only. Mowqf commission on it. */
export const TRANSPORT_PER_WORKER_DAY = 20;
export const TRANSPORT_COMMISSION = 0.15;

/** Wallet caps (Bank Al-Maghrib levels). */
export const WALLET_CAPS: Record<string, number> = { '000': 200, '1': 200, '2': 5000, '3': 20000 };

/** BaaS sandbox conventions. */
export const BAAS_INSTANT_CAP = 20000;
export const BAAS_APPROVAL_THRESHOLD = 10000;

/** CIH fees from the sandbox docs. */
export const CIH_FEES = { gab: 3, merchantToWallet: 0, walletToMerchant: 0, virement: 0, cashOut: 0 };

export type Service = { id: string; icon: string; ar: string; fr: string; wage: number; isFarm?: boolean };

/** 12 services (icons = Material Symbols). wage = recommended daily wage in Casablanca (HYPOTHESIS). */
export const SERVICES: Service[] = [
  { id: 'electrician', icon: 'bolt', ar: 'كهربائي', fr: 'Électricien', wage: 250 },
  { id: 'plumber', icon: 'plumbing', ar: 'بلومبي', fr: 'Plombier', wage: 250 },
  { id: 'painter', icon: 'format_paint', ar: 'صباغ', fr: 'Peintre', wage: 200 },
  { id: 'mason', icon: 'construction', ar: 'بنّاي', fr: 'Maçon', wage: 200 },
  { id: 'tiler', icon: 'grid_on', ar: 'زلّايجي', fr: 'Carreleur', wage: 220 },
  { id: 'carpenter', icon: 'carpenter', ar: 'نجّار', fr: 'Menuisier', wage: 230 },
  { id: 'carrier', icon: 'local_shipping', ar: 'حمّال', fr: 'Manutention', wage: 150 },
  { id: 'cleaning', icon: 'cleaning_services', ar: 'تنقية', fr: 'Ménage', wage: 150 },
  { id: 'garden', icon: 'yard', ar: 'جردة', fr: 'Jardinage', wage: 150 },
  { id: 'farm', icon: 'agriculture', ar: 'الفلاحة', fr: 'Agriculture', wage: 120, isFarm: true },
  { id: 'moving', icon: 'inventory_2', ar: 'رحيل', fr: 'Déménagement', wage: 180 },
  { id: 'labour', icon: 'engineering', ar: 'خدام عادي', fr: 'Manœuvre', wage: 150 },
];

export const serviceById = (id: string) => SERVICES.find((s) => s.id === id) ?? SERVICES[0];

export const HOURS_OPTIONS = [
  { hours: 8, start: '08:00', end: '17:00' },
  { hours: 6, start: '09:00', end: '15:00' },
  { hours: 4, start: '14:00', end: '18:00' },
];

/** Minimum legal daily wage for a job. */
export function legalFloor(categoryId: string, hours: number) {
  return serviceById(categoryId).isFarm ? SMAG_DAILY : +(SMIG_HOURLY * hours).toFixed(2);
}

/** Minimum lead time before start (hours). */
export const leadTimeHours = (isBulk: boolean) => (isBulk ? 48 : 4);
