// Employer cancellation rules (brief section 5). Percentages are proposals to validate.
export type CancelInput = { wagePerDay: number; startAt: Date; now: Date; confirmedWorkers: number; checkedInWorkers: number; total: number };
export type CancelResult = {
  rule: 'FREE' | 'LATE' | 'ON_SITE';
  percent: number;
  compPerWorker: number; // to each affected worker (80%)
  mowqfPerWorker: number; // 20%
  affectedWorkers: number;
  feeTotal: number;
  refund: number;
};

export function cancellationFee(c: CancelInput): CancelResult {
  const hoursBefore = (c.startAt.getTime() - c.now.getTime()) / 36e5;
  let rule: CancelResult['rule'] = 'FREE';
  let percent = 0;
  let affected = 0;
  if (c.checkedInWorkers > 0) { rule = 'ON_SITE'; percent = 0.5; affected = c.checkedInWorkers; }
  else if (hoursBefore < 24) { rule = 'LATE'; percent = 0.25; affected = c.confirmedWorkers; }
  const perWorker = c.wagePerDay * percent;
  const compPerWorker = +(perWorker * 0.8).toFixed(2);
  const mowqfPerWorker = +(perWorker * 0.2).toFixed(2);
  const feeTotal = +(perWorker * affected).toFixed(2);
  return { rule, percent, compPerWorker, mowqfPerWorker, affectedWorkers: affected, feeTotal, refund: +(c.total - feeTotal).toFixed(2) };
}
