// Demo data. Everything that touches money goes through the real CIH layer (cihClient -> mock),
// except "past bank history" (older wallet transactions), which is written straight into the mock.
// Usage: npm run setup (create tables + seed) / npm run demo:reset (wipe + seed)
import { eq, sql } from 'drizzle-orm';
import { db, users, jobs, applications, escrowEntries, disputes, favorites, notifications, cihCallLogs, mockWallets, mockTransactions, mockPending, mockBaasAccounts, mockBaasPayments, mockPaymentLinks, settings } from './index';
import { escrowRails, baas } from '../lib/cih/client';
import { setSetting, MOWQF } from '../lib/settings';
import { registerUser, nextKybStep, depositBaas } from '../lib/onboarding';
import { createJob, apply, setApplicant, fundJob, checkIn, markDone, releaseNow, rateWorker } from '../lib/jobs';
import { DISTRICTS } from '../lib/geo';

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
const jitter = (v: number, r = 0.02) => +(v + (Math.random() - 0.5) * r).toFixed(5);
const D = Object.fromEntries(DISTRICTS.map((d) => [d.fr, d]));

async function wipe() {
  for (const t of [applications, escrowEntries, disputes, favorites, notifications, jobs, users, cihCallLogs, mockTransactions, mockPending, mockBaasPayments, mockPaymentLinks, mockBaasAccounts, mockWallets, settings]) {
    await db.delete(t);
  }
}

async function setWallet(contractId: string, balance: number) {
  await db.update(mockWallets).set({ balance }).where(eq(mockWallets.contractId, contractId));
}

export async function seedDemo(log: (m: string) => void = console.log) {
  log('Wiping demo data…');
  await wipe();

  // --- Mowqf's own CIH identities -------------------------------------------------
  log('Creating Mowqf escrow merchant wallet + collection account (CIH API)…');
  const merchant = await escrowRails.createMowqfMerchant();
  await setSetting(MOWQF.keys.merchantContract, merchant.contractId);
  const mw = (await db.select().from(mockWallets).where(eq(mockWallets.contractId, merchant.contractId)))[0];
  await setSetting(MOWQF.keys.merchantRib, mw.rib);
  const collect = await baas.createAccount({ onboardingId: 'onb_MOWQF', accountType: 'COMPTE_COURANT_PRO', currency: 'MAD', label: 'Mowqf collecte', merchantEnabled: true });
  // The collection account settles into the escrow wallet (same RIB) in the mock.
  await db.update(mockBaasAccounts).set({ rib: mw.rib, iban: `MA64${mw.rib}` }).where(eq(mockBaasAccounts.accountId, collect.accountId));
  await setSetting(MOWQF.keys.collectAccount, collect.accountId);

  // --- Employers --------------------------------------------------------------------
  log('Creating employers…');
  const salma = await registerUser({ role: 'EMPLOYER', name: 'سلمى بنعلي', phone: '0661000001', cin: 'BE482100', lat: D['Maarif'].lat, lng: D['Maarif'].lng, isDemo: true });
  await setWallet(salma.walletContractId!, 5650); // after the seeded past job: 4,850 MAD
  await db.update(users).set({ ratingAvg: 4.9, ratingCount: 14 }).where(eq(users.id, salma.id));

  const atlas = await registerUser({ role: 'EMPLOYER', name: 'كريم التازي', phone: '0661000002', cin: 'BK193842', lat: D['Berrechid'].lat, lng: D['Berrechid'].lng, isBusiness: true, businessName: 'فيرمة أطلس', isDemo: true });
  for (let i = 0; i < 5; i++) await nextKybStep({ ...(await db.select().from(users).where(eq(users.id, atlas.id)))[0] }, { legalName: 'Ferme Atlas SARL', ice: '002384910000042' });
  const atlasNow = (await db.select().from(users).where(eq(users.id, atlas.id)))[0];
  await depositBaas(atlasNow.baasAccountId!, 84200);
  await db.update(users).set({ ratingAvg: 4.8, ratingCount: 31 }).where(eq(users.id, atlas.id));

  // --- Workers ----------------------------------------------------------------------
  log('Creating workers (CIH wallet N1 -> N2 each)…');
  type W = { name: string; phone: string; cin: string; skills: string[]; at: string; rating: number; count: number; jobs: number; onTime: number; points: number; balance: number };
  const mainWorkers: W[] = [
    { name: 'حميد الكبير', phone: '0662000001', cin: 'BH482910', skills: ['painter', 'electrician'], at: 'Sidi Maarouf', rating: 4.9, count: 19, jobs: 34, onTime: 97, points: 180, balance: 1400 },
    { name: 'يوسف المرابط', phone: '0662000002', cin: 'BJ120934', skills: ['mason', 'tiler'], at: 'Hay Hassani', rating: 5.0, count: 42, jobs: 42, onTime: 99, points: 340, balance: 900 },
    { name: 'عبد الله الفاسي', phone: '0662000003', cin: 'BL773201', skills: ['farm', 'carrier'], at: 'Bouskoura', rating: 4.7, count: 8, jobs: 9, onTime: 92, points: 60, balance: 300 },
    { name: 'طارق العلوي', phone: '0662000004', cin: 'BK550812', skills: ['electrician', 'plumber'], at: 'Maarif', rating: 4.8, count: 27, jobs: 27, onTime: 97, points: 150, balance: 650 },
    { name: 'سعيد الإدريسي', phone: '0662000005', cin: 'BE901122', skills: ['painter', 'cleaning'], at: 'Ain Sebaa', rating: 4.9, count: 51, jobs: 51, onTime: 100, points: 320, balance: 1200 },
    { name: 'أمين الراشدي', phone: '0662000006', cin: 'BH300417', skills: ['painter', 'labour'], at: 'Sidi Maarouf', rating: 4.6, count: 22, jobs: 22, onTime: 94, points: 120, balance: 400 },
  ];
  const farmNames = ['رشيد بوزيد', 'عمر السعيدي', 'حسن الناصري', 'مصطفى الدكالي', 'إبراهيم الشاوي', 'خالد المراكشي', 'نور الدين الحريزي', 'محمد البرشيدي', 'عزيز الوردي', 'لحسن أيت علي', 'المهدي الزياني', 'جمال الرحماني', 'بوشعيب المزابي', 'رضوان الفلاحي'];
  const farm: W[] = farmNames.map((name, i) => ({
    name, phone: `06630000${String(i + 1).padStart(2, '0')}`, cin: `BL${700000 + i}`, skills: ['farm', 'carrier'], at: i % 2 ? 'Berrechid' : 'Bouskoura',
    rating: i < 3 ? 0 : +(4.3 + ((i * 7) % 7) / 10).toFixed(1), count: i < 3 ? 0 : 5 + i * 3, jobs: i < 3 ? 1 + i : 5 + i * 3, onTime: i < 3 ? 100 : 88 + (i % 12), points: i < 3 ? 10 : 40 + i * 15, balance: 100 + i * 20,
  }));
  const created: Record<string, string> = {};
  for (const w of [...mainWorkers, ...farm]) {
    const loc = D[w.at];
    const u = await registerUser({ role: 'WORKER', name: w.name, phone: w.phone, cin: w.cin, skills: w.skills, lat: jitter(loc.lat), lng: jitter(loc.lng), isDemo: true });
    await db.update(users).set({ ratingAvg: w.rating, ratingCount: w.count, jobsDone: w.jobs, onTimeRate: w.onTime, loyaltyPoints: w.points }).where(eq(users.id, u.id));
    await setWallet(u.walletContractId!, w.balance);
    created[w.name] = u.id;
  }

  // Past bank history for Hamid's income card (before the demo, written into the mock directly).
  const hamid = (await db.select().from(users).where(eq(users.id, created['حميد الكبير'])))[0];
  let earned = 0;
  for (let i = 0; i < 33; i++) {
    const amount = [200, 250, 200, 300, 250][i % 5];
    earned += amount;
    const date = new Date(Date.now() - (150 - i * 4.4) * 864e5);
    await db.insert(mockTransactions).values({ contractId: hamid.walletContractId!, type: 'MW', sign: '+', amount, counterparty: 'Mowqf SARL', clientNote: 'Mowqf', reference: `H${100000 + i}`, createdAt: date });
    if (i % 6 === 5) await db.insert(mockTransactions).values({ contractId: hamid.walletContractId!, type: 'GAB', sign: '-', amount: 1200, fees: 3, clientNote: 'Retrait GAB sans carte', reference: `G${100000 + i}`, createdAt: new Date(date.getTime() + 864e5) });
  }

  // --- A past, fully paid job (runs the real escrow flow) ----------------------------
  log('Running a past job through the escrow (fund -> check-in -> done -> release)…');
  const salmaU = (await db.select().from(users).where(eq(users.id, salma.id)))[0];
  const said = (await db.select().from(users).where(eq(users.id, created['سعيد الإدريسي'])))[0];
  const amine = (await db.select().from(users).where(eq(users.id, created['أمين الراشدي'])))[0];
  const past = await createJob(salmaU, {
    category: 'painter', description: 'صباغة جوج بيوت والصالون، جوج طبقات', lang: 'ar', chips: ['tools', 'hours'],
    workLat: D['Maarif'].lat, workLng: D['Maarif'].lng, pickupLat: D['Maarif'].lat + 0.004, pickupLng: D['Maarif'].lng, pickupLabel: 'محطة الترامواي المعاريف',
    startDate: day(1), hours: 8, days: 2, workers: 2, wage: 200, backup: 0, transport: false, favFirst: false, autoPick: false,
  });
  for (const w of [said, amine]) {
    const a = await apply(w, past.id);
    await setApplicant(salmaU, past.id, a.id, 'confirm');
  }
  await fundJob(salmaU, past.id, 'wallet');
  for (const w of [said, amine]) await checkIn(w, past.id, 'QR', past.checkinCode);
  await markDone(salmaU, past.id);
  await releaseNow(salmaU, past.id);
  const pastApps = await db.select().from(applications).where(eq(applications.jobId, past.id));
  for (const a of pastApps) await rateWorker(salmaU, past.id, a.id, 5, a.workerId === said.id);
  await db.update(jobs).set({ startDate: day(-3), createdAt: new Date(Date.now() - 4 * 864e5) }).where(eq(jobs.id, past.id));
  await db.insert(favorites).values({ employerId: salma.id, workerId: hamid.id }).onConflictDoNothing();

  // --- Open jobs ----------------------------------------------------------------------
  log('Creating open jobs…');
  const electrician = await createJob(salmaU, {
    category: 'electrician', description: 'بغيت كهربائي يصلح طابلو الضو ويبدل 4 ديال البريزات فالصالون', lang: 'ar', chips: ['hours', 'tools'],
    workLat: D['Maarif'].lat, workLng: D['Maarif'].lng, pickupLat: D['Maarif'].lat, pickupLng: D['Maarif'].lng, pickupLabel: 'الدار (المعاريف)',
    startDate: day(2), hours: 8, days: 1, workers: 1, wage: 250, backup: 0, transport: false, favFirst: false, autoPick: false,
  });
  await apply((await db.select().from(users).where(eq(users.id, created['طارق العلوي'])))[0], electrician.id);

  await createJob(salmaU, {
    category: 'painter', description: 'صباغة الصالون والكولوار، الصباغة والأدوات متوفرة، الغدا موفر', lang: 'ar', chips: ['hours', 'tools', 'meal'],
    workLat: D['Sidi Maarouf'].lat, workLng: D['Sidi Maarouf'].lng, pickupLat: D['Sidi Maarouf'].lat + 0.006, pickupLng: D['Sidi Maarouf'].lng - 0.01, pickupLabel: 'محطة الترامواي سيدي معروف',
    startDate: day(1), hours: 8, days: 3, workers: 1, wage: 200, backup: 0, transport: false, favFirst: false, autoPick: false,
  });

  const farmJob = await createJob(atlasNow, {
    category: 'farm', description: 'Récolte des tomates sous serre, 3 hectares. Caisses fournies. Eau et ombre sur place.', lang: 'fr', chips: ['hours', 'tools', 'water', 'transport', 'safety'],
    workLat: D['Berrechid'].lat, workLng: D['Berrechid'].lng, pickupLat: D['Bouskoura'].lat, pickupLng: D['Bouskoura'].lng, pickupLabel: 'رومبوان بوسكورة',
    startDate: day(4), hours: 8, days: 5, workers: 12, wage: 120, backup: 2, transport: true, favFirst: true, autoPick: true,
  });
  for (const name of [...farmNames, 'عبد الله الفاسي']) await apply((await db.select().from(users).where(eq(users.id, created[name])))[0], farmJob.id);

  await createJob(atlasNow, {
    category: 'carrier', description: 'Chargement de caisses dans les camions, 2 jours.', lang: 'fr', chips: ['hours', 'safety'],
    workLat: D['Berrechid'].lat, workLng: D['Berrechid'].lng, pickupLat: D['Berrechid'].lat, pickupLng: D['Berrechid'].lng, pickupLabel: 'باب الضيعة',
    startDate: day(3), hours: 8, days: 2, workers: 6, wage: 160, backup: 0, transport: false, favFirst: false, autoPick: true,
  });

  // Start the demo with a clean CIH log.
  await db.delete(cihCallLogs);
  await db.run(sql`VACUUM`);
  const all = await db.select().from(users);
  log(`Done: ${all.length} users. Demo accounts: Salma 0661000001, Ferme Atlas 0661000002, Hamid 0662000001.`);
}

// CLI entry (npm run seed / demo:reset)
if (process.argv[1]?.includes('seed')) {
  seedDemo().then(() => process.exit(0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
