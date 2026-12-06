// Job lifecycle + escrow logic (the heart of Mowqf).
//
//   OPEN ──confirm crew──▶ (filled) ──lock wages at CIH──▶ FUNDED ──check-in──▶ IN_PROGRESS
//     │                                                      │                      │
//     └──cancel──▶ CANCELLED ◀──cancel (fee rules)───────────┘                      ▼
//                                                AWAITING_RELEASE (dispute window, auto-release)
//                                                         │                │
//                                                         ▼                ▼
//                                                        PAID         DISPUTED (frozen part)
import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import { applications, db, disputes, escrowEntries, favorites, jobs, users, Job, User } from '@/db';
import { AppError } from './api';
import { baas, escrowRails } from './cih/client';
import { BACKUP_TO_MOWQF, BACKUP_TO_WORKER, BULK_THRESHOLD, DISPUTE_WINDOW_MINUTES, HOURS_OPTIONS, TRANSPORT_COMMISSION, legalFloor, leadTimeHours, serviceById } from './config';
import { quote } from './fees';
import { cancellationFee } from './cancellation';
import { autoPick, tierOf, workerScore } from './scoring';
import { haversineKm, nearestDistrict } from './geo';
import { buildCard, JobCard, parseCard } from './jobcard';
import { toDarija } from './ai';

const ACTIVE_CREW = ['CONFIRMED', 'CHECKED_IN', 'DONE', 'PAID', 'DISPUTED'];
const round2 = (n: number) => Math.round(n * 100) / 100;
export const maskName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[0][0]}.` : first;
};
const parseSkills = (s: string) => {
  try { return JSON.parse(s) as string[]; } catch { return []; }
};
const startAtOf = (job: Job) => {
  const t = HOURS_OPTIONS.find((h) => h.hours === job.hours)?.start ?? job.startTime;
  return new Date(`${job.startDate}T${t}:00`);
};
const code6 = () => Math.random().toString(36).slice(2, 8).toUpperCase();

async function getJob(id: string) {
  const job = (await db.select().from(jobs).where(eq(jobs.id, id)))[0];
  if (!job) throw new AppError(404, 'NOT_FOUND', 'Job not found');
  return job;
}
async function getUser(id: string) {
  return (await db.select().from(users).where(eq(users.id, id)))[0];
}
async function ledger(jobId: string, type: string, amount: number, extra: { workerId?: string; cihRef?: string; note?: string } = {}) {
  await db.insert(escrowEntries).values({ jobId, type, amount: round2(amount), note: '', ...extra });
}
async function appsOf(jobId: string) {
  return db.select().from(applications).where(eq(applications.jobId, jobId)).orderBy(applications.createdAt);
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------
export type CreateJobInput = {
  category: string; description: string; lang: 'ar' | 'fr'; chips: string[]; doneMeans?: string; aiSummary?: string;
  workLat: number; workLng: number; pickupLat: number; pickupLng: number; pickupLabel?: string;
  startDate: string; hours: number; days: number; workers: number; wage: number;
  backup: number; transport: boolean; favFirst: boolean; autoPick: boolean;
};

export async function createJob(employer: User, i: CreateJobInput) {
  const svc = serviceById(i.category);
  const floor = legalFloor(svc.id, i.hours);
  if (i.wage < floor) throw new AppError(422, 'BELOW_MINIMUM_WAGE', `Wage below the legal minimum (${floor} MAD/day)`);
  const q = quote({ workers: i.workers, days: i.days, wage: i.wage, backup: i.backup, transport: i.transport });
  const startAt = new Date(`${i.startDate}T${(HOURS_OPTIONS.find((h) => h.hours === i.hours) ?? HOURS_OPTIONS[0]).start}:00`);
  const lead = leadTimeHours(q.isBulk);
  if ((startAt.getTime() - Date.now()) / 36e5 < lead) throw new AppError(422, 'LEAD_TIME', `Start must be at least ${lead}h from now for ${q.isBulk ? 'bulk' : 'occasional'} jobs`);
  const card: JobCard = i.aiSummary
    ? { summary: i.aiSummary, requirements: buildCard({ ...i, hours: i.hours }).requirements, doneMeans: i.doneMeans || buildCard({ ...i, hours: i.hours }).doneMeans }
    : buildCard({ category: i.category, description: i.description, lang: i.lang, chips: i.chips, doneMeans: i.doneMeans, hours: i.hours });
  const darija = await toDarija({ category: i.category, card, lang: i.lang, chips: i.chips, hours: i.hours, description: i.description });
  const district = nearestDistrict(i.workLat, i.workLng);
  const pickupDistrict = nearestDistrict(i.pickupLat, i.pickupLng);
  const [job] = await db.insert(jobs).values({
    employerId: employer.id, category: svc.id, district: district.ar,
    descriptionOriginal: i.description, descriptionLang: i.lang,
    jobCard: JSON.stringify(card), jobCardDarija: JSON.stringify(darija),
    workLat: i.workLat, workLng: i.workLng, workLabel: district.ar,
    pickupLat: i.pickupLat, pickupLng: i.pickupLng, pickupLabel: i.pickupLabel || pickupDistrict.ar,
    startDate: i.startDate, hours: i.hours, startTime: (HOURS_OPTIONS.find((h) => h.hours === i.hours) ?? HOURS_OPTIONS[0]).start,
    days: i.days, workersNeeded: i.workers, wagePerDay: i.wage, isBulk: q.isBulk,
    backupCount: i.backup, transport: i.transport, favFirst: q.isBulk && i.favFirst, autoPick: q.isBulk && i.autoPick,
    wagesTotal: q.wagesTotal, addonsTotal: q.addonsTotal, feeNormal: q.feeNormal, feeCharged: q.feeCharged, total: q.total,
    status: 'OPEN', checkinCode: code6(),
  }).returning();
  return job;
}

// ---------------------------------------------------------------------------
// Applications
// ---------------------------------------------------------------------------
export async function apply(worker: User, jobId: string) {
  const job = await getJob(jobId);
  if (job.status !== 'OPEN') throw new AppError(409, 'JOB_CLOSED', 'This job is no longer open');
  if (job.employerId === worker.id) throw new AppError(409, 'OWN_JOB', 'Cannot apply to your own job');
  const existing = (await db.select().from(applications).where(and(eq(applications.jobId, jobId), eq(applications.workerId, worker.id))))[0];
  if (existing && existing.status !== 'DECLINED') return existing;
  if (existing) {
    await db.update(applications).set({ status: 'APPLIED' }).where(eq(applications.id, existing.id));
    return { ...existing, status: 'APPLIED' };
  }
  const [app] = await db.insert(applications).values({ jobId, workerId: worker.id, status: 'APPLIED' }).returning();
  return app;
}

export async function withdraw(worker: User, jobId: string) {
  const job = await getJob(jobId);
  if (job.status !== 'OPEN') throw new AppError(409, 'LOCKED', 'Wages already locked: contact support to withdraw');
  await db.delete(applications).where(and(eq(applications.jobId, jobId), eq(applications.workerId, worker.id)));
}

async function assertOwner(employer: User, jobId: string) {
  const job = await getJob(jobId);
  if (job.employerId !== employer.id) throw new AppError(403, 'FORBIDDEN', 'Not your job');
  return job;
}

export async function setApplicant(employer: User, jobId: string, appId: string, action: 'confirm' | 'decline' | 'unconfirm') {
  const job = await assertOwner(employer, jobId);
  if (job.status !== 'OPEN') throw new AppError(409, 'LOCKED', 'Crew is locked after funding');
  const apps = await appsOf(jobId);
  const app = apps.find((a) => a.id === appId);
  if (!app) throw new AppError(404, 'NOT_FOUND', 'Applicant not found');
  if (action === 'confirm') {
    const confirmed = apps.filter((a) => a.status === 'CONFIRMED').length;
    if (confirmed >= job.workersNeeded) throw new AppError(409, 'CREW_FULL', 'Crew already complete');
    await db.update(applications).set({ status: 'CONFIRMED' }).where(eq(applications.id, appId));
  } else if (action === 'decline') {
    await db.update(applications).set({ status: 'DECLINED' }).where(eq(applications.id, appId));
  } else {
    await db.update(applications).set({ status: 'APPLIED' }).where(eq(applications.id, appId));
  }
}

async function candidatesFor(job: Job) {
  const apps = await appsOf(job.id);
  const favs = await db.select().from(favorites).where(eq(favorites.employerId, job.employerId));
  const favIds = new Set(favs.map((f) => f.workerId));
  const ws = apps.length ? await db.select().from(users).where(inArray(users.id, apps.map((a) => a.workerId))) : [];
  return apps.map((a) => {
    const w = ws.find((x) => x.id === a.workerId)!;
    return { ...w, id: a.id, workerId: w.id, appStatus: a.status, isFavorite: favIds.has(w.id) };
  });
}

/** Bulk: confirm the best N applicants (score + favorites, 20% seats kept for newcomers). */
export async function autoPickCrew(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  if (job.status !== 'OPEN') throw new AppError(409, 'LOCKED', 'Crew is locked after funding');
  const cands = (await candidatesFor(job)).filter((c) => c.appStatus === 'APPLIED' || c.appStatus === 'CONFIRMED');
  const picked = autoPick(cands, job.workersNeeded);
  const pickedIds = new Set(picked.map((p) => p.id));
  for (const c of cands) {
    await db.update(applications).set({ status: pickedIds.has(c.id) ? 'CONFIRMED' : 'APPLIED' }).where(eq(applications.id, c.id));
  }
  return { picked: picked.length };
}

// ---------------------------------------------------------------------------
// Funding: lock the wages at CIH (escrow)
// ---------------------------------------------------------------------------
export async function fundJob(employer: User, jobId: string, route: 'wallet' | 'pro' | 'link') {
  const job = await assertOwner(employer, jobId);
  if (job.status !== 'OPEN') throw new AppError(409, 'ALREADY_FUNDED', 'Wages already locked');
  const apps = await appsOf(jobId);
  const crew = apps.filter((a) => a.status === 'CONFIRMED');
  if (crew.length < job.workersNeeded) throw new AppError(409, 'CREW_INCOMPLETE', `Confirm ${job.workersNeeded - crew.length} more worker(s) first`);
  const note = `Mowqf ${serviceById(job.category).fr} ${job.id.slice(0, 6)}`;
  const refs: string[] = [];
  let approved = false;
  if (route === 'wallet') {
    if (!employer.walletContractId) throw new AppError(409, 'NO_WALLET', 'No CIH wallet on this account');
    const r = await escrowRails.fundFromWallet({ contractId: employer.walletContractId, phone: employer.phone, amount: job.total, note });
    refs.push(r.reference);
  } else if (route === 'pro') {
    if (!employer.baasAccountId) throw new AppError(409, 'NO_PRO_ACCOUNT', 'Open a CIH Pro account first (Account tab)');
    // Sandbox cap: 20,000 MAD per instant transfer -> split large bulk jobs.
    let left = job.total;
    while (left > 0.001) {
      const chunk = Math.min(left, 20000);
      const r = await baas.fundEscrow({ debtorAccountId: employer.baasAccountId, amount: round2(chunk), remittanceInfo: note });
      refs.push(r.reference);
      approved = approved || r.approved;
      left = round2(left - chunk);
    }
  } else {
    const link = await baas.fundByLink({ amount: job.total, description: note, reference: job.id });
    await baas.completeLink(link.paymentLinkId);
    refs.push(link.paymentLinkId);
  }
  await ledger(job.id, 'FUND', job.total, { cihRef: refs.join(','), note: route });
  // Backups: next best applicants go on standby (they get the standby fee if not called).
  if (job.backupCount > 0) {
    const pool = (await candidatesFor(job)).filter((c) => c.appStatus === 'APPLIED');
    const backups = [...pool].sort((a, b) => workerScore(b, b.isFavorite) - workerScore(a, a.isFavorite)).slice(0, job.backupCount);
    for (const b of backups) await db.update(applications).set({ status: 'BACKUP', isBackup: true }).where(eq(applications.id, b.id));
  }
  await db.update(applications).set({ status: 'DECLINED' }).where(and(eq(applications.jobId, jobId), eq(applications.status, 'APPLIED')));
  await db.update(jobs).set({ status: 'FUNDED', fundedRoute: route }).where(eq(jobs.id, jobId));
  return { references: refs, approved };
}

// ---------------------------------------------------------------------------
// Job day
// ---------------------------------------------------------------------------
export async function checkIn(worker: User, jobId: string, method: 'GPS' | 'QR', code?: string, lat?: number, lng?: number) {
  const job = await getJob(jobId);
  if (!['FUNDED', 'IN_PROGRESS'].includes(job.status)) throw new AppError(409, 'NOT_READY', 'Check-in opens once the wages are locked');
  const app = (await db.select().from(applications).where(and(eq(applications.jobId, jobId), eq(applications.workerId, worker.id))))[0];
  if (!app || !['CONFIRMED', 'CHECKED_IN'].includes(app.status)) throw new AppError(403, 'NOT_IN_CREW', 'You are not in this crew');
  if (method === 'QR' && (code || '').trim().toUpperCase() !== job.checkinCode) throw new AppError(422, 'BAD_CODE', 'Wrong check-in code');
  let distanceKm: number | null = null;
  if (method === 'GPS' && lat != null && lng != null) distanceKm = round2(haversineKm(lat, lng, job.pickupLat, job.pickupLng));
  if (app.status !== 'CHECKED_IN') {
    await db.update(applications).set({ status: 'CHECKED_IN', checkedInAt: new Date(), checkinMethod: method }).where(eq(applications.id, app.id));
  }
  if (job.status === 'FUNDED') await db.update(jobs).set({ status: 'IN_PROGRESS' }).where(eq(jobs.id, jobId));
  return { distanceKm };
}

export async function markNoShow(employer: User, jobId: string, appId: string) {
  const job = await assertOwner(employer, jobId);
  if (!['FUNDED', 'IN_PROGRESS'].includes(job.status)) throw new AppError(409, 'NOT_ALLOWED', 'Only during the job day');
  const app = (await appsOf(jobId)).find((a) => a.id === appId);
  if (!app || app.status !== 'CONFIRMED') throw new AppError(409, 'NOT_ALLOWED', 'Only a confirmed worker who did not check in');
  await db.update(applications).set({ status: 'NO_SHOW' }).where(eq(applications.id, appId));
  const w = await getUser(app.workerId);
  await db.update(users).set({ noShows: w.noShows + 1, loyaltyPoints: Math.max(0, w.loyaltyPoints - 20) }).where(eq(users.id, w.id));
  // Call a backup automatically if one is on standby: he takes the no-show's escrowed wage.
  const backup = (await appsOf(jobId)).find((a) => a.status === 'BACKUP');
  if (backup) {
    await db.update(applications).set({ status: 'CONFIRMED', calledIn: true }).where(eq(applications.id, backup.id));
    return { backupCalled: maskName((await getUser(backup.workerId)).name) };
  }
  return { backupCalled: null };
}

/** Employer confirms the work is done: opens the dispute window, then wages are released automatically. */
export async function markDone(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  if (!['FUNDED', 'IN_PROGRESS'].includes(job.status)) throw new AppError(409, 'NOT_ALLOWED', 'Job is not in progress');
  for (const a of await appsOf(jobId)) {
    if (a.status === 'CONFIRMED' || a.status === 'CHECKED_IN') await db.update(applications).set({ status: 'DONE' }).where(eq(applications.id, a.id));
  }
  const releaseAt = new Date(Date.now() + DISPUTE_WINDOW_MINUTES * 60_000);
  await db.update(jobs).set({ status: 'AWAITING_RELEASE', releaseAt }).where(eq(jobs.id, jobId));
  return { releaseAt };
}

/** Pay everyone who is owed money (wages, standby fees), refund what is left, keep Mowqf fees. */
export async function releaseJob(jobId: string, by: 'EMPLOYER' | 'AUTO' | 'SUPPORT' = 'AUTO') {
  const job = await getJob(jobId);
  if (job.status !== 'AWAITING_RELEASE' && !(by === 'SUPPORT' && job.status === 'DISPUTED')) return { paid: 0 };
  const apps = await appsOf(jobId);
  const openDisputes = await db.select().from(disputes).where(and(eq(disputes.jobId, jobId), eq(disputes.status, 'OPEN')));
  const frozen = new Set(openDisputes.map((d) => d.applicationId));
  const wage = job.wagePerDay * job.days;
  let paid = 0;
  for (const a of apps) {
    if (a.status !== 'DONE' || frozen.has(a.id)) continue;
    const w = await getUser(a.workerId);
    const r = await escrowRails.payOut({ phone: w.phone, amount: wage, note: `Mowqf ${serviceById(job.category).fr}` });
    await db.update(applications).set({ status: 'PAID', paidAmount: wage, paidRef: r.reference, paidAt: new Date() }).where(eq(applications.id, a.id));
    const onTime = a.checkedInAt ? 1 : 0;
    await db.update(users).set({
      jobsDone: w.jobsDone + 1,
      loyaltyPoints: w.loyaltyPoints + 10 + (onTime ? 5 : 0),
      onTimeRate: round2((w.onTimeRate * w.jobsDone + (onTime ? 100 : 70)) / (w.jobsDone + 1)),
    }).where(eq(users.id, w.id));
    await ledger(job.id, 'RELEASE', wage, { workerId: w.id, cihRef: r.reference, note: maskName(w.name) });
    paid++;
  }
  // Backups never called: standby fee (20 to the worker, 5 to Mowqf).
  for (const a of apps.filter((x) => x.status === 'BACKUP')) {
    const w = await getUser(a.workerId);
    const r = await escrowRails.payOut({ phone: w.phone, amount: BACKUP_TO_WORKER, note: 'Mowqf standby' });
    await db.update(applications).set({ status: 'PAID', paidAmount: BACKUP_TO_WORKER, paidRef: r.reference, paidAt: new Date() }).where(eq(applications.id, a.id));
    await ledger(job.id, 'STANDBY', BACKUP_TO_WORKER, { workerId: w.id, cihRef: r.reference, note: maskName(w.name) });
  }
  if (frozen.size === 0) {
    await settleRemainder(job, apps);
    await db.update(jobs).set({ status: 'PAID' }).where(eq(jobs.id, jobId));
  } else {
    await db.update(jobs).set({ status: 'DISPUTED' }).where(eq(jobs.id, jobId));
  }
  return { paid };
}

/** After all workers are settled: Mowqf fees, transport partner, refund of unused money to the employer. */
async function settleRemainder(job: Job, apps: Awaited<ReturnType<typeof appsOf>>) {
  const wage = job.wagePerDay * job.days;
  const backupsAssigned = apps.filter((a) => a.isBackup).length;
  const standbyPaid = apps.filter((a) => a.isBackup && !a.calledIn).length;
  const noShows = apps.filter((a) => a.status === 'NO_SHOW').length;
  const calledIn = apps.filter((a) => a.calledIn).length;
  // Mowqf keeps 5 MAD per backup seat that was filled (called in or on standby).
  const mowqfFees = job.feeCharged + backupsAssigned * BACKUP_TO_MOWQF;
  void standbyPaid;
  if (mowqfFees > 0) await ledger(job.id, 'FEE', mowqfFees, { note: 'Mowqf' });
  if (job.transport) {
    const t = job.workersNeeded * job.days * 20;
    await ledger(job.id, 'TRANSPORT', t, { note: `partner ${Math.round((1 - TRANSPORT_COMMISSION) * 100)}% / Mowqf ${Math.round(TRANSPORT_COMMISSION * 100)}% (simulated partner payout)` });
  }
  // Refund: wages of no-shows not replaced + backup seats nobody filled (25 each)
  // + the 20 MAD standby part of backups who were called in (they earned the full wage instead).
  const refund = round2(Math.max(0, noShows - calledIn) * wage + (job.backupCount - backupsAssigned) * (BACKUP_TO_WORKER + BACKUP_TO_MOWQF) + calledIn * BACKUP_TO_WORKER);
  if (refund > 0) await refundEmployer(job, refund, 'Unused escrow');
}

async function refundEmployer(job: Job, amount: number, note: string) {
  const employer = await getUser(job.employerId);
  if (job.fundedRoute === 'wallet' && employer.walletContractId) {
    const r = await escrowRails.payOut({ phone: employer.phone, amount, note: `Mowqf refund` });
    await ledger(job.id, 'REFUND', amount, { cihRef: r.reference, note });
  } else {
    // Pro / card payers: refund by bank transfer from Mowqf's account (planned integration, simulated here).
    await ledger(job.id, 'REFUND', amount, { note: `${note} (bank transfer, simulated)` });
  }
}

/** Lazy auto-release: called on reads, so no cron is needed for the demo. */
export async function settleDueJobs() {
  const due = await db.select().from(jobs).where(and(eq(jobs.status, 'AWAITING_RELEASE'), lte(jobs.releaseAt, new Date())));
  for (const j of due) await releaseJob(j.id, 'AUTO');
}

/** Demo helper (⏩) and "Pay now": release immediately. */
export async function releaseNow(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  if (job.status !== 'AWAITING_RELEASE') throw new AppError(409, 'NOT_ALLOWED', 'Mark the job as done first');
  await db.update(jobs).set({ releaseAt: new Date() }).where(eq(jobs.id, jobId));
  return releaseJob(jobId, 'EMPLOYER');
}

// ---------------------------------------------------------------------------
// Disputes, cancellation, ratings
// ---------------------------------------------------------------------------
export async function openDispute(user: User, jobId: string, applicationId: string, reason: string, note: string) {
  const job = await getJob(jobId);
  const app = (await appsOf(jobId)).find((a) => a.id === applicationId || (user.role === 'WORKER' && a.workerId === user.id));
  if (!app) throw new AppError(404, 'NOT_FOUND', 'Worker not found on this job');
  if (user.role === 'EMPLOYER' && job.employerId !== user.id) throw new AppError(403, 'FORBIDDEN', 'Not your job');
  if (user.role === 'WORKER' && app.workerId !== user.id) throw new AppError(403, 'FORBIDDEN', 'Not your job');
  if (!['FUNDED', 'IN_PROGRESS', 'AWAITING_RELEASE', 'DISPUTED'].includes(job.status)) throw new AppError(409, 'NOT_ALLOWED', 'Disputes are possible while wages are held');
  const [d] = await db.insert(disputes).values({ jobId, applicationId: app.id, openedBy: user.role, reason, note }).returning();
  if (user.role === 'EMPLOYER') await db.update(applications).set({ status: 'DISPUTED' }).where(eq(applications.id, app.id));
  return d;
}

/** Support decision: pay the worker (requirements met) or refund the employer. */
export async function resolveDispute(disputeId: string, decision: 'PAY' | 'REFUND') {
  const d = (await db.select().from(disputes).where(eq(disputes.id, disputeId)))[0];
  if (!d || d.status !== 'OPEN') throw new AppError(404, 'NOT_FOUND', 'Open dispute not found');
  const job = await getJob(d.jobId);
  const app = (await appsOf(job.id)).find((a) => a.id === d.applicationId)!;
  const wage = job.wagePerDay * job.days;
  if (decision === 'PAY') {
    if (app.status !== 'PAID') await db.update(applications).set({ status: 'DONE' }).where(eq(applications.id, app.id));
  } else {
    await db.update(applications).set({ status: 'CANCELLED' }).where(eq(applications.id, app.id));
    await refundEmployer(job, wage, 'Dispute resolved for employer');
  }
  await db.update(disputes).set({ status: decision === 'PAY' ? 'RESOLVED_PAY' : 'RESOLVED_REFUND' }).where(eq(disputes.id, d.id));
  const stillOpen = await db.select().from(disputes).where(and(eq(disputes.jobId, job.id), eq(disputes.status, 'OPEN')));
  if (['AWAITING_RELEASE', 'DISPUTED'].includes(job.status)) {
    if (stillOpen.length === 0) await db.update(jobs).set({ status: 'AWAITING_RELEASE', releaseAt: new Date() }).where(eq(jobs.id, job.id));
    if (stillOpen.length === 0 || decision === 'PAY') await releaseJob(job.id, 'SUPPORT');
  }
}

export async function cancelPreview(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  const apps = await appsOf(jobId);
  if (job.status === 'OPEN') return { funded: false, rule: 'FREE' as const, percent: 0, feeTotal: 0, compPerWorker: 0, mowqfPerWorker: 0, affectedWorkers: 0, refund: 0 };
  if (!['FUNDED', 'IN_PROGRESS'].includes(job.status)) throw new AppError(409, 'NOT_ALLOWED', 'This job can no longer be cancelled');
  const c = cancellationFee({
    wagePerDay: job.wagePerDay, startAt: startAtOf(job), now: new Date(), total: job.total,
    confirmedWorkers: apps.filter((a) => a.status === 'CONFIRMED' || a.status === 'CHECKED_IN').length,
    checkedInWorkers: apps.filter((a) => a.status === 'CHECKED_IN').length,
  });
  return { funded: true, ...c };
}

export async function cancelJob(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  const preview = await cancelPreview(employer, jobId);
  const apps = await appsOf(jobId);
  if (preview.funded && preview.feeTotal > 0) {
    const affected = apps.filter((a) => (preview.rule === 'ON_SITE' ? a.status === 'CHECKED_IN' : ['CONFIRMED', 'CHECKED_IN'].includes(a.status)));
    for (const a of affected) {
      const w = await getUser(a.workerId);
      const r = await escrowRails.payOut({ phone: w.phone, amount: preview.compPerWorker, note: 'Mowqf cancellation' });
      await ledger(job.id, 'CANCEL_COMP', preview.compPerWorker, { workerId: w.id, cihRef: r.reference, note: maskName(w.name) });
      await db.update(applications).set({ paidAmount: preview.compPerWorker, paidRef: r.reference, paidAt: new Date() }).where(eq(applications.id, a.id));
    }
    await ledger(job.id, 'FEE', preview.mowqfPerWorker * preview.affectedWorkers, { note: 'Cancellation 20%' });
  }
  if (preview.funded && preview.refund > 0) await refundEmployer(job, preview.refund, 'Cancellation refund');
  await db.update(applications).set({ status: 'CANCELLED' }).where(and(eq(applications.jobId, jobId), inArray(applications.status, ['APPLIED', 'CONFIRMED', 'CHECKED_IN', 'BACKUP'])));
  await db.update(jobs).set({ status: 'CANCELLED' }).where(eq(jobs.id, jobId));
  return preview;
}

export async function rateWorker(employer: User, jobId: string, appId: string, stars: number, favorite?: boolean) {
  await assertOwner(employer, jobId);
  const app = (await appsOf(jobId)).find((a) => a.id === appId);
  if (!app) throw new AppError(404, 'NOT_FOUND', 'Applicant not found');
  const w = await getUser(app.workerId);
  if (app.starsFromEmployer == null) {
    const count = w.ratingCount + 1;
    await db.update(users).set({ ratingAvg: round2((w.ratingAvg * w.ratingCount + stars) / count), ratingCount: count, loyaltyPoints: w.loyaltyPoints + (stars === 5 ? 5 : 0) }).where(eq(users.id, w.id));
  }
  await db.update(applications).set({ starsFromEmployer: stars }).where(eq(applications.id, appId));
  if (favorite === true) await db.insert(favorites).values({ employerId: employer.id, workerId: w.id }).onConflictDoNothing();
  if (favorite === false) await db.delete(favorites).where(and(eq(favorites.employerId, employer.id), eq(favorites.workerId, w.id)));
}

export async function rateEmployer(worker: User, jobId: string, stars: number) {
  const job = await getJob(jobId);
  const app = (await db.select().from(applications).where(and(eq(applications.jobId, jobId), eq(applications.workerId, worker.id))))[0];
  if (!app) throw new AppError(404, 'NOT_FOUND', 'Not your job');
  const e = await getUser(job.employerId);
  if (app.starsFromWorker == null) {
    const count = e.ratingCount + 1;
    await db.update(users).set({ ratingAvg: round2((e.ratingAvg * e.ratingCount + stars) / count), ratingCount: count }).where(eq(users.id, e.id));
  }
  await db.update(applications).set({ starsFromWorker: stars }).where(eq(applications.id, app.id));
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------
export function publicWorker(w: User, extra: { isFavorite?: boolean; distanceKm?: number } = {}) {
  const tier = tierOf(w.loyaltyPoints);
  return {
    id: w.id, name: maskName(w.name), fullName: w.name, rating: w.ratingCount ? w.ratingAvg : null, ratingCount: w.ratingCount,
    jobsDone: w.jobsDone, onTimeRate: Math.round(w.onTimeRate), noShows: w.noShows, tier, verified: w.kycStatus === 'VERIFIED',
    skills: parseSkills(w.skills), ...extra,
  };
}

export async function employerJobView(employer: User, jobId: string) {
  const job = await assertOwner(employer, jobId);
  const cands = await candidatesFor(job);
  const ledgerRows = await db.select().from(escrowEntries).where(eq(escrowEntries.jobId, jobId)).orderBy(escrowEntries.createdAt);
  const disputeRows = await db.select().from(disputes).where(eq(disputes.jobId, jobId)).orderBy(desc(disputes.createdAt));
  const apps = await appsOf(jobId);
  return {
    job: jobSummary(job),
    card: parseCard(job.jobCard),
    cardDarija: parseCard(job.jobCardDarija),
    applicants: cands.map((c) => {
      const a = apps.find((x) => x.id === c.id)!;
      const confirmed = ACTIVE_CREW.includes(a.status);
      return {
        applicationId: a.id, status: a.status, isBackup: a.isBackup, calledIn: a.calledIn, checkedInAt: a.checkedInAt, checkinMethod: a.checkinMethod,
        paidAmount: a.paidAmount, paidRef: a.paidRef, stars: a.starsFromEmployer, phone: confirmed ? c.phone : null,
        worker: publicWorker(c as unknown as User, { isFavorite: c.isFavorite, distanceKm: round2(haversineKm(c.lat, c.lng, job.workLat, job.workLng)) }),
        score: Math.round(workerScore(c, c.isFavorite)),
      };
    }),
    ledger: ledgerRows,
    disputes: disputeRows,
    checkinCode: job.checkinCode,
  };
}

export function jobSummary(job: Job) {
  const svc = serviceById(job.category);
  return {
    id: job.id, category: job.category, icon: svc.icon, titleAr: `${svc.ar} — ${job.district}`, titleFr: `${svc.fr} — ${job.district}`,
    district: job.district, startDate: job.startDate, startTime: job.startTime, hours: job.hours, days: job.days,
    workersNeeded: job.workersNeeded, wagePerDay: job.wagePerDay, isBulk: job.isBulk, backupCount: job.backupCount, transport: job.transport,
    favFirst: job.favFirst, autoPick: job.autoPick, wagesTotal: job.wagesTotal, addonsTotal: job.addonsTotal,
    feeNormal: job.feeNormal, feeCharged: job.feeCharged, total: job.total, status: job.status, fundedRoute: job.fundedRoute,
    releaseAt: job.releaseAt, workLat: job.workLat, workLng: job.workLng, pickupLat: job.pickupLat, pickupLng: job.pickupLng,
    pickupLabel: job.pickupLabel, workLabel: job.workLabel, descriptionOriginal: job.descriptionOriginal, descriptionLang: job.descriptionLang,
    createdAt: job.createdAt,
  };
}

export async function employerJobs(employer: User) {
  const rows = await db.select().from(jobs).where(eq(jobs.employerId, employer.id)).orderBy(desc(jobs.createdAt));
  const out = [];
  for (const j of rows) {
    const apps = await appsOf(j.id);
    const applied = apps.filter((a) => a.status === 'APPLIED').length;
    const confirmed = apps.filter((a) => ACTIVE_CREW.includes(a.status) && !a.isBackup || (a.isBackup && a.calledIn && ACTIVE_CREW.includes(a.status))).length;
    const arrived = apps.filter((a) => a.checkedInAt).length;
    let action: { ar: string; fr: string } | null = null;
    if (j.status === 'OPEN' && confirmed >= j.workersNeeded) action = { ar: 'الطاقم كامل: احجز الخلصة ف CIH', fr: 'Équipe complète : bloquez les salaires' };
    else if (j.status === 'OPEN' && applied > 0) action = { ar: `${applied} متقدم كيتسنى التأكيد`, fr: `${applied} candidat(s) à confirmer` };
    else if (j.status === 'IN_PROGRESS') action = { ar: `${arrived}/${j.workersNeeded} وصلو · أكّد ملي تسالي`, fr: `${arrived}/${j.workersNeeded} arrivés · validez la fin` };
    else if (j.status === 'AWAITING_RELEASE') action = { ar: 'الخلصة غادي تخرج أوتوماتيكياً', fr: 'Paiement automatique en attente' };
    else if (j.status === 'DISPUTED') action = { ar: 'نزاع مفتوح: الدعم غادي يتصل بيك', fr: 'Litige ouvert : le support vous contacte' };
    out.push({ ...jobSummary(j), applied, confirmed, arrived, action });
  }
  return out;
}

export async function workerFeed(worker: User) {
  const rows = await db.select().from(jobs).where(eq(jobs.status, 'OPEN')).orderBy(desc(jobs.createdAt));
  const myApps = await db.select().from(applications).where(eq(applications.workerId, worker.id));
  const skills = parseSkills(worker.skills);
  const favs = await db.select().from(favorites).where(eq(favorites.workerId, worker.id));
  const out = [];
  for (const j of rows) {
    if (j.employerId === worker.id) continue;
    const dist = haversineKm(worker.lat, worker.lng, j.workLat, j.workLng);
    if (dist > 50) continue;
    const e = await getUser(j.employerId);
    const mine = myApps.find((a) => a.jobId === j.id);
    out.push({
      ...jobSummary(j), card: parseCard(j.jobCardDarija), distanceKm: round2(dist), matchesSkills: skills.includes(j.category),
      privateInvite: favs.some((f) => f.employerId === j.employerId),
      employer: { name: e.businessName || maskName(e.name), rating: e.ratingCount ? e.ratingAvg : null, verified: e.kycStatus === 'VERIFIED' },
      myStatus: mine?.status ?? null,
    });
  }
  return out.sort((a, b) => Number(b.privateInvite) - Number(a.privateInvite) || Number(b.matchesSkills) - Number(a.matchesSkills) || a.distanceKm - b.distanceKm);
}

export async function workerJobView(worker: User, jobId: string) {
  const j = await getJob(jobId);
  const e = await getUser(j.employerId);
  const mine = (await db.select().from(applications).where(and(eq(applications.jobId, jobId), eq(applications.workerId, worker.id))))[0];
  const dispute = mine ? (await db.select().from(disputes).where(eq(disputes.applicationId, mine.id)))[0] : undefined;
  return {
    ...jobSummary(j), card: parseCard(j.jobCardDarija), distanceKm: round2(haversineKm(worker.lat, worker.lng, j.workLat, j.workLng)),
    employer: { name: e.businessName || maskName(e.name), rating: e.ratingCount ? e.ratingAvg : null, verified: e.kycStatus === 'VERIFIED', phone: mine && ACTIVE_CREW.includes(mine.status) ? e.phone : null },
    my: mine ? { applicationId: mine.id, status: mine.status, paidAt: mine.paidAt, isBackup: mine.isBackup, calledIn: mine.calledIn, checkedInAt: mine.checkedInAt, paidAmount: mine.paidAmount, paidRef: mine.paidRef, starsFromWorker: mine.starsFromWorker, dispute: dispute?.status ?? null } : null,
    // Only reveal the check-in code to nobody: the worker scans it from the employer's screen.
  };
}

export async function workerMyJobs(worker: User) {
  const myApps = await db.select().from(applications).where(eq(applications.workerId, worker.id)).orderBy(desc(applications.createdAt));
  const out = [];
  for (const a of myApps) {
    if (a.status === 'DECLINED') continue;
    out.push(await workerJobView(worker, a.jobId));
  }
  return out;
}

export { BULK_THRESHOLD, startAtOf };
