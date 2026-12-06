export const dynamic = 'force-dynamic';
import { json } from '@/lib/api';
import { BACKUP_FEE, BACKUP_TO_MOWQF, BACKUP_TO_WORKER, BULK_THRESHOLD, DISPUTE_WINDOW_MINUTES, HOURS_OPTIONS, LAUNCH_OFFER, SERVICES, SMAG_DAILY, SMIG_HOURLY, TRANSPORT_PER_WORKER_DAY, leadTimeHours } from '@/lib/config';
import { REQUIREMENT_CHIPS } from '@/lib/jobcard';
import { aiEnabled } from '@/lib/ai';
import { cihMode } from '@/lib/cih/client';

export async function GET() {
  return json({
    bulkThreshold: BULK_THRESHOLD, launchOffer: LAUNCH_OFFER, services: SERVICES, hours: HOURS_OPTIONS, smag: SMAG_DAILY, smigHourly: SMIG_HOURLY,
    backupFee: BACKUP_FEE, backupToWorker: BACKUP_TO_WORKER, backupToMowqf: BACKUP_TO_MOWQF, transportPerWorkerDay: TRANSPORT_PER_WORKER_DAY,
    disputeWindowMinutes: DISPUTE_WINDOW_MINUTES, leadTime: { bulk: leadTimeHours(true), occasional: leadTimeHours(false) },
    chips: REQUIREMENT_CHIPS.map(({ id, ar, fr }) => ({ id, ar, fr })), aiEnabled: aiEnabled(), cihMode,
  });
}
