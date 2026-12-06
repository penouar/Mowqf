import { describe, expect, it } from 'vitest';
import { quote } from './fees';
import { cancellationFee } from './cancellation';
import { autoPick } from './scoring';

describe('fees', () => {
  it('occasional job: 8% min 10 MAD, waived by the launch offer', () => {
    const q = quote({ workers: 1, days: 1, wage: 250, backup: 0, transport: false }, 5, 'all');
    expect(q.isBulk).toBe(false);
    expect(q.feeNormal).toBe(20);
    expect(q.feeCharged).toBe(0);
    expect(q.total).toBe(250);
  });
  it('bulk threshold switches to per-worker-day tiers', () => {
    const q = quote({ workers: 12, days: 5, wage: 120, backup: 2, transport: true }, 5, 'none');
    expect(q.isBulk).toBe(true);
    expect(q.feeNormal).toBe(150); // 12 x 5 x 2.5
    expect(q.addonsTotal).toBe(50 + 1200);
    expect(q.total).toBe(7200 + 1250 + 150);
  });
  it('launch offer "bulk" keeps occasional fees', () => {
    expect(quote({ workers: 1, days: 1, wage: 200, backup: 0, transport: false }, 5, 'bulk').feeCharged).toBe(16);
    expect(quote({ workers: 5, days: 1, wage: 200, backup: 0, transport: false }, 5, 'bulk').feeCharged).toBe(0);
  });
});

describe('cancellation', () => {
  const base = { wagePerDay: 100, total: 1000, confirmedWorkers: 3, checkedInWorkers: 0 };
  it('free more than 24h before', () => {
    const r = cancellationFee({ ...base, startAt: new Date('2026-12-10T08:00:00'), now: new Date('2026-12-08T08:00:00') });
    expect(r.rule).toBe('FREE');
    expect(r.refund).toBe(1000);
  });
  it('25% under 24h, 80/20 split', () => {
    const r = cancellationFee({ ...base, startAt: new Date('2026-12-10T08:00:00'), now: new Date('2026-12-09T20:00:00') });
    expect(r.rule).toBe('LATE');
    expect(r.compPerWorker).toBe(20);
    expect(r.feeTotal).toBe(75);
  });
  it('50% once workers checked in', () => {
    const r = cancellationFee({ ...base, checkedInWorkers: 2, startAt: new Date('2026-12-10T08:00:00'), now: new Date('2026-12-10T08:10:00') });
    expect(r.rule).toBe('ON_SITE');
    expect(r.feeTotal).toBe(100);
    expect(r.refund).toBe(900);
  });
});

describe('auto-pick', () => {
  it('keeps 20% of seats for newcomers', () => {
    const vets = Array.from({ length: 10 }, (_, i) => ({ id: `v${i}`, ratingAvg: 4.9, ratingCount: 20, jobsDone: 30, onTimeRate: 98, noShows: 0 }));
    const news = Array.from({ length: 5 }, (_, i) => ({ id: `n${i}`, ratingAvg: 0, ratingCount: 0, jobsDone: 1, onTimeRate: 100, noShows: 0 }));
    const picked = autoPick([...vets, ...news], 10);
    expect(picked).toHaveLength(10);
    expect(picked.filter((p) => p.id.startsWith('n'))).toHaveLength(2);
  });
});
