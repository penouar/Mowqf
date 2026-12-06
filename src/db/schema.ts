// Mowqf database schema (Drizzle ORM on SQLite/libSQL).
// Two groups of tables:
//  1) App domain: users, jobs, applications, escrow ledger, disputes, favorites...
//  2) Stateful CIH mock: wallets, transactions, BaaS accounts/payments — stands in for the bank.
import { sqliteTable, text, integer, real, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID().replace(/-/g, '').slice(0, 20));
const createdAt = () => integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(() => new Date());

// ---------------------------------------------------------------------------
// App domain
// ---------------------------------------------------------------------------

export const users = sqliteTable('users', {
  id: id(),
  role: text('role').notNull(), // WORKER | EMPLOYER
  name: text('name').notNull(),
  phone: text('phone').notNull().unique(),
  cin: text('cin'),
  kycStatus: text('kyc_status').notNull().default('PENDING'), // PENDING | VERIFIED
  city: text('city').notNull().default('الدار البيضاء'),
  lat: real('lat').notNull().default(33.5731),
  lng: real('lng').notNull().default(-7.5898),
  walletContractId: text('wallet_contract_id'), // CIH wallet (workers + individual employers)
  walletLevel: text('wallet_level'), // N1 | N2 | N3
  rib: text('rib'), // linked CIH bank account (optional, "Link my CIH account")
  isBusiness: integer('is_business', { mode: 'boolean' }).notNull().default(false),
  businessName: text('business_name'),
  baasAccountId: text('baas_account_id'), // CIH Pro account (business employers)
  kybStep: integer('kyb_step').notNull().default(0), // 0..5 BaaS onboarding progress
  // worker profile
  skills: text('skills').notNull().default('[]'), // JSON array of category ids
  ratingAvg: real('rating_avg').notNull().default(0),
  ratingCount: integer('rating_count').notNull().default(0),
  jobsDone: integer('jobs_done').notNull().default(0),
  onTimeRate: real('on_time_rate').notNull().default(100),
  noShows: integer('no_shows').notNull().default(0),
  loyaltyPoints: integer('loyalty_points').notNull().default(0),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
});

export const jobs = sqliteTable('jobs', {
  id: id(),
  employerId: text('employer_id').notNull(),
  category: text('category').notNull(),
  district: text('district').notNull().default('المعاريف'),
  descriptionOriginal: text('description_original').notNull().default(''),
  descriptionLang: text('description_lang').notNull().default('ar'), // ar | fr
  jobCard: text('job_card').notNull().default('{}'), // JSON JobCard in the employer's language
  jobCardDarija: text('job_card_darija').notNull().default('{}'), // JSON JobCard translated for workers
  workLat: real('work_lat').notNull(),
  workLng: real('work_lng').notNull(),
  workLabel: text('work_label').notNull().default(''),
  pickupLat: real('pickup_lat').notNull(),
  pickupLng: real('pickup_lng').notNull(),
  pickupLabel: text('pickup_label').notNull().default(''),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  startTime: text('start_time').notNull().default('08:00'),
  hours: integer('hours').notNull().default(8),
  days: integer('days').notNull().default(1),
  workersNeeded: integer('workers_needed').notNull().default(1),
  wagePerDay: integer('wage_per_day').notNull(),
  isBulk: integer('is_bulk', { mode: 'boolean' }).notNull().default(false),
  backupCount: integer('backup_count').notNull().default(0),
  transport: integer('transport', { mode: 'boolean' }).notNull().default(false),
  favFirst: integer('fav_first', { mode: 'boolean' }).notNull().default(false),
  autoPick: integer('auto_pick', { mode: 'boolean' }).notNull().default(false),
  wagesTotal: real('wages_total').notNull().default(0),
  addonsTotal: real('addons_total').notNull().default(0),
  feeNormal: real('fee_normal').notNull().default(0), // Mowqf fee after launch
  feeCharged: real('fee_charged').notNull().default(0), // Mowqf fee charged now
  total: real('total').notNull().default(0), // amount locked at CIH
  status: text('status').notNull().default('OPEN'), // OPEN | FUNDED | IN_PROGRESS | AWAITING_RELEASE | PAID | DISPUTED | CANCELLED
  fundedRoute: text('funded_route'), // wallet | pro | link
  checkinCode: text('checkin_code').notNull(),
  releaseAt: integer('release_at', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
});

export const applications = sqliteTable('applications', {
  id: id(),
  jobId: text('job_id').notNull(),
  workerId: text('worker_id').notNull(),
  // APPLIED | CONFIRMED | BACKUP | DECLINED | CHECKED_IN | DONE | PAID | NO_SHOW | CANCELLED | DISPUTED
  status: text('status').notNull().default('APPLIED'),
  isBackup: integer('is_backup', { mode: 'boolean' }).notNull().default(false),
  calledIn: integer('called_in', { mode: 'boolean' }).notNull().default(false),
  checkedInAt: integer('checked_in_at', { mode: 'timestamp_ms' }),
  checkinMethod: text('checkin_method'), // GPS | QR
  paidAmount: real('paid_amount').notNull().default(0),
  paidRef: text('paid_ref'),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
  starsFromEmployer: integer('stars_from_employer'),
  starsFromWorker: integer('stars_from_worker'),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('app_job_worker').on(t.jobId, t.workerId)]);

// Escrow ledger on top of CIH rails: the money physically sits in Mowqf's CIH merchant wallet.
export const escrowEntries = sqliteTable('escrow_entries', {
  id: id(),
  jobId: text('job_id').notNull(),
  type: text('type').notNull(), // FUND | RELEASE | STANDBY | CANCEL_COMP | REFUND | FEE | TRANSPORT
  amount: real('amount').notNull(),
  workerId: text('worker_id'),
  cihRef: text('cih_ref'),
  note: text('note').notNull().default(''),
  createdAt: createdAt(),
});

export const disputes = sqliteTable('disputes', {
  id: id(),
  jobId: text('job_id').notNull(),
  applicationId: text('application_id').notNull(),
  openedBy: text('opened_by').notNull(), // EMPLOYER | WORKER
  reason: text('reason').notNull(),
  note: text('note').notNull().default(''),
  status: text('status').notNull().default('OPEN'), // OPEN | RESOLVED_PAY | RESOLVED_REFUND
  createdAt: createdAt(),
});

export const favorites = sqliteTable('favorites', {
  id: id(),
  employerId: text('employer_id').notNull(),
  workerId: text('worker_id').notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('fav_pair').on(t.employerId, t.workerId)]);

export const notifications = sqliteTable('notifications', {
  id: id(),
  userId: text('user_id').notNull(),
  textAr: text('text_ar').notNull(),
  textFr: text('text_fr').notNull().default(''),
  read: integer('read', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
});

// Every call to the CIH layer (mock or sandbox): shown on /admin as proof of integration.
export const cihCallLogs = sqliteTable('cih_call_logs', {
  id: id(),
  service: text('service').notNull(),
  method: text('method').notNull(),
  path: text('path').notNull(),
  status: integer('status').notNull(),
  request: text('request').notNull(),
  response: text('response').notNull(),
  mode: text('mode').notNull(), // mock | sandbox
  createdAt: createdAt(),
});

// ---------------------------------------------------------------------------
// Stateful CIH mock: same shapes as the CIH docs, balances really move.
// ---------------------------------------------------------------------------

export const mockWallets = sqliteTable('mock_wallets', {
  contractId: text('contract_id').primaryKey(),
  phone: text('phone').notNull().unique(),
  type: text('type').notNull(), // CLIENT | MERCHANT
  level: text('level').notNull().default('000'), // 000 = N1, 2 = N2, 3 = N3
  status: text('status').notNull().default('PRECREATED'), // PRECREATED | ACTIVE
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  legalId: text('legal_id'),
  rib: text('rib').notNull(),
  balance: real('balance').notNull().default(0),
  token: text('token'),
  createdAt: createdAt(),
});

export const mockTransactions = sqliteTable('mock_transactions', {
  id: id(),
  contractId: text('contract_id').notNull(),
  type: text('type').notNull(), // TM | MW | GAB | CO | VIR | CI | SEED
  sign: text('sign').notNull(), // + | -
  amount: real('amount').notNull(),
  fees: real('fees').notNull().default(0),
  counterparty: text('counterparty').notNull().default(''),
  clientNote: text('client_note').notNull().default(''),
  reference: text('reference').notNull(),
  createdAt: createdAt(),
});

// Pending two-step operations (simulation -> OTP -> confirmation)
export const mockPending = sqliteTable('mock_pending', {
  token: text('token').primaryKey(),
  kind: text('kind').notNull(),
  payload: text('payload').notNull(),
  used: integer('used', { mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
});

export const mockBaasAccounts = sqliteTable('mock_baas_accounts', {
  accountId: text('account_id').primaryKey(),
  onboardingId: text('onboarding_id'),
  label: text('label').notNull(),
  iban: text('iban').notNull(),
  rib: text('rib').notNull(),
  merchantId: text('merchant_id'),
  balance: real('balance').notNull().default(0),
  createdAt: createdAt(),
});

export const mockBaasPayments = sqliteTable('mock_baas_payments', {
  paymentId: text('payment_id').primaryKey(),
  debtorAccountId: text('debtor_account_id').notNull(),
  creditorName: text('creditor_name').notNull(),
  creditorIban: text('creditor_iban').notNull(),
  amount: real('amount').notNull(),
  status: text('status').notNull(), // PENDING_APPROVAL | EXECUTED | REJECTED
  idempotencyKey: text('idempotency_key').notNull().unique(),
  remittanceInfo: text('remittance_info').notNull(),
  createdAt: createdAt(),
});

export const mockPaymentLinks = sqliteTable('mock_payment_links', {
  paymentLinkId: text('payment_link_id').primaryKey(),
  accountId: text('account_id').notNull(),
  amount: real('amount').notNull(),
  description: text('description').notNull(),
  reference: text('reference').notNull().default(''),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | PAID
  createdAt: createdAt(),
});

export type User = typeof users.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Application = typeof applications.$inferSelect;

/** Key/value app settings (e.g. Mowqf's escrow merchant wallet contract id). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
