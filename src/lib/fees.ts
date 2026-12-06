import { BACKUP_FEE, BULK_THRESHOLD, LAUNCH_OFFER, TRANSPORT_PER_WORKER_DAY } from './config';

export type QuoteInput = { workers: number; days: number; wage: number; backup: number; transport: boolean };
export type Quote = {
  isBulk: boolean;
  wagesTotal: number;
  backupTotal: number;
  transportTotal: number;
  addonsTotal: number;
  feeNormal: number; // Mowqf fee after the launch offer
  feeCharged: number; // what is charged now
  launchOffer: boolean;
  total: number; // amount locked at CIH
};

/** Bulk: flat fee per worker per day, decreasing by tiers. Occasional: 8% of wages, minimum 10 MAD. (HYPOTHESIS) */
export function normalFee(isBulk: boolean, workers: number, days: number, wagesTotal: number) {
  if (isBulk) {
    const perWorkerDay = workers > 50 ? 2 : workers > 10 ? 2.5 : 3;
    return +(workers * days * perWorkerDay).toFixed(2);
  }
  return Math.max(10, Math.round(wagesTotal * 0.08));
}

export function quote(q: QuoteInput, threshold = BULK_THRESHOLD, offer = LAUNCH_OFFER): Quote {
  const isBulk = q.workers >= threshold;
  const wagesTotal = q.workers * q.days * q.wage;
  const backupTotal = q.backup * BACKUP_FEE;
  const transportTotal = q.transport ? q.workers * q.days * TRANSPORT_PER_WORKER_DAY : 0;
  const addonsTotal = backupTotal + transportTotal;
  const feeNormal = normalFee(isBulk, q.workers, q.days, wagesTotal);
  const launchOffer = offer === 'all' || (offer === 'bulk' && isBulk);
  const feeCharged = launchOffer ? 0 : feeNormal;
  return { isBulk, wagesTotal, backupTotal, transportTotal, addonsTotal, feeNormal, feeCharged, launchOffer, total: wagesTotal + addonsTotal + feeCharged };
}
