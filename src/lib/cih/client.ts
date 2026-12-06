// cihClient: the only place the app talks to CIH.
//  - CIH_MODE=mock    -> calls our stateful mock in-process (same paths/payloads as the docs)
//  - CIH_MODE=sandbox -> real HTTP calls to CIH_WALLET_BASE_URL / CIH_BAAS_BASE_URL with OAuth2
// Every call is written to cih_call_logs (shown on /admin) so the jury can see real requests.
import { db, cihCallLogs } from '@/db';
import { BAAS, handleMock, OAUTH, WALLET_V1, WALLET_V2 } from './mock';
import { SANDBOX_OTP } from '@/lib/config';
import { getSetting, MOWQF } from '@/lib/settings';

const MODE = (process.env.CIH_MODE || 'mock') as 'mock' | 'sandbox';

export class CihError extends Error {
  constructor(public status: number, public code: string, message: string, public service: string) {
    super(message);
  }
}

type CallOpts = { query?: Record<string, string>; body?: any; idempotent?: boolean };
// Shared across route bundles (Next dev compiles each route separately).
const g = globalThis as unknown as { __cihToken?: { token: string; exp: number } | null; __cihLastGet?: Map<string, number> };
const lastGet = (g.__cihLastGet ??= new Map());

async function getToken() {
  if (g.__cihToken && g.__cihToken.exp > Date.now()) return g.__cihToken.token;
  const r = await raw('OAuth2 getAccessToken (3.1)', 'POST', OAUTH, { body: { grant_type: 'client_credentials' } }, false);
  g.__cihToken = { token: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 };
  return g.__cihToken.token;
}

async function raw(service: string, method: string, path: string, o: CallOpts, auth = true) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) headers['Authorization'] = `Bearer ${await getToken()}`;
  if (o.idempotent) headers['Idempotency-Key'] = crypto.randomUUID();
  const qs = o.query && Object.keys(o.query).length ? '?' + new URLSearchParams(o.query).toString() : '';
  let status: number;
  let body: any;
  if (MODE === 'mock') {
    const res = await handleMock({ method, path, query: o.query || {}, body: o.body, headers });
    status = res.status;
    body = res.body;
  } else {
    const base = path.startsWith(BAAS) ? process.env.CIH_BAAS_BASE_URL || '' : process.env.CIH_WALLET_BASE_URL || process.env.CIH_BASE_URL || '';
    const res = await fetch(base + path + qs, { method, headers, body: method === 'GET' ? undefined : JSON.stringify(o.body ?? {}) });
    status = res.status;
    body = await res.json().catch(() => ({}));
  }
  // Screens poll balances every few seconds: log a repeated read at most once per 30 s to keep the log readable.
  const quiet = method === 'GET' && status < 400 && Date.now() - (lastGet.get(path + qs) ?? 0) < 30_000;
  if (method === 'GET') lastGet.set(path + qs, Date.now());
  if (!quiet) await db.insert(cihCallLogs).values({
    service, method, path: path + qs, status, mode: MODE,
    request: JSON.stringify({ headers: { ...headers, Authorization: headers.Authorization ? 'Bearer ***' : undefined }, body: o.body ?? null }),
    response: JSON.stringify(body),
  });
  if (status >= 400) {
    const code = body?.error?.code || 'CIH_ERROR';
    const msg = body?.error?.message || body?.message || `CIH ${status}`;
    throw new CihError(status, code, msg, service);
  }
  return body?.result ?? body;
}

const call = (service: string, method: string, path: string, o: CallOpts = {}) => raw(service, method, path, o);

async function mowqfMerchant() {
  const contractId = await getSetting(MOWQF.keys.merchantContract);
  if (!contractId) throw new CihError(500, 'NOT_SEEDED', 'Mowqf merchant wallet missing: run npm run setup', 'config');
  return { contractId, phone: MOWQF.merchantPhone };
}

// ---------------------------------------------------------------------------
// Wallet API (individuals: workers + individual employers)
// ---------------------------------------------------------------------------
export const wallet = {
  /** 3.2 + 3.3: pre-create an N1 wallet then activate it with the OTP. */
  async create(p: { phone: string; firstName: string; lastName: string; operator?: string }) {
    const pre = await call('PreCreateClientAccount (Wallet 3.2)', 'POST', `${WALLET_V1}/wallet`, {
      query: { state: 'precreate' },
      body: { phoneNumber: p.phone, phoneOperator: p.operator || 'IAM', clientFirstName: p.firstName, clientLastName: p.lastName, email: '', placeOfBirth: '', dateOfBirth: '', clientAddress: '', gender: '', legalType: '', legalId: '' },
    });
    const act = await call('ActivateClientAccount (Wallet 3.3)', 'POST', `${WALLET_V1}/wallet`, { query: { state: 'activate' }, body: { otp: SANDBOX_OTP, token: pre.token } });
    return { contractId: act.contractId as string, rib: act.rib as string };
  },
  /** 3.13: upgrade to N2 with the CIN (simulation -> OTP -> confirmation). */
  async upgradeN2(p: { contractId: string; phone: string; firstName: string; lastName: string; cin: string; cinScan?: string }) {
    const sim = await call('preUpgrade simulation (Wallet 3.13.1)', 'POST', `${WALLET_V1}/wallet/preupgrade`, { query: { step: 'simulation' }, body: { ContractId: p.contractId, Level: '2' } });
    await call('GetUpgradeOTP (Wallet 3.13.2)', 'POST', `${WALLET_V1}/wallet/active/client/otp`, { body: { phoneNumber: p.phone } });
    await call('preUpgrade confirmation (Wallet 3.13.3)', 'POST', `${WALLET_V1}/wallet/preupgrade`, {
      query: { step: 'confirmation' },
      body: { ...sim, firstName: p.firstName, lastName: p.lastName, mobileNumber: p.phone, documentType1: '01', legalId1: p.cin, documentScan1: (p.cinScan || '').slice(0, 64), otp: SANDBOX_OTP, productIdDestination: '002' },
    });
    return { level: 'N2' };
  },
  /** 3.9 */
  async balance(contractId: string) {
    const r = await call('GetAccountBalance (Wallet 3.9)', 'GET', `${WALLET_V1}/wallet/balance`, { query: { contractid: contractId } });
    return Number(String(r.balance?.[0]?.value ?? '0').replace(',', '.'));
  },
  /** 3.8 */
  async history(contractId: string) {
    const r = await call('GetClientHistoric (Wallet 3.8)', 'GET', `${WALLET_V1}/wallet/operations`, { query: { contractid: contractId, PageNumber: '1' } });
    return (r as any[]).map((t) => ({ amount: Number(t.amount), fees: Number(t.totalFrai || 0), sign: t.sign as string, type: t.type as string, note: t.clientNote as string, counterparty: t.beneficiaryFirstName as string, reference: t.referenceId as string, date: t.date as string }));
  },
  /** 3.22: cardless ATM withdrawal, returns the CIH Express withdrawal reference. */
  async atm(p: { contractId: string; phone: string; amount: number }) {
    const sim = await call('RGabSimulation (Wallet 3.22.1)', 'POST', `${WALLET_V1}/wallet/cash/gab/out`, { query: { step: 'simulation' }, body: { ContractId: p.contractId, Amount: String(p.amount) } });
    await call('GabGetOtp (Wallet 3.22.2)', 'POST', `${WALLET_V1}/wallet/cash/gab/otp`, { body: { phoneNumber: p.phone } });
    const conf = await call('RGabConfirmation (Wallet 3.22.3)', 'POST', `${WALLET_V1}/wallet/cash/gab/out`, { query: { step: 'confirmation' }, body: { ContractId: p.contractId, PhoneNumberBeneficiary: p.phone, Token: sim.token, ReferenceId: sim.referenceId, Otp: SANDBOX_OTP } });
    return { reference: conf.transfertCihExpressReference as string, fee: Number(sim.totalFrai) };
  },
  /** 3.11: cash out at a CIH agent. */
  async cashOut(p: { phone: string; amount: number }) {
    const sim = await call('CashOutSimulation (Wallet 3.11.1)', 'POST', `${WALLET_V1}/wallet/cash/out`, { query: { step: 'simulation' }, body: { phoneNumber: p.phone, amount: String(p.amount), fees: '0' } });
    await call('GetCashOutOTP (Wallet 3.11.2)', 'POST', `${WALLET_V1}/wallet/cash/out/otp`, { body: { phoneNumber: p.phone } });
    const conf = await call('CASH OUT Confirmation (Wallet 3.11.3)', 'POST', `${WALLET_V1}/wallet/cash/out`, { query: { step: 'confirmation' }, body: { token: sim.token, phoneNumber: p.phone, otp: SANDBOX_OTP, amount: String(p.amount), fees: '0' } });
    return { reference: conf.transactionReference as string };
  },
  /** 3.28: transfer wages to the worker's CIH bank account (RIB). */
  async toBank(p: { contractId: string; phone: string; amount: number; rib: string; firstName: string; lastName: string }) {
    const sim = await call('TransfertVirementSimulation (Wallet 3.28.1)', 'POST', `${WALLET_V1}/wallet/transfer/virement`, { query: { step: 'simulation' }, body: { clientNote: 'Mowqf', ContractId: p.contractId, Amount: String(p.amount), destinationPhone: p.phone, mobileNumber: p.phone, RIB: p.rib } });
    await call('TransfertVirementOTP (Wallet 3.28.2)', 'POST', `${WALLET_V1}/wallet/transfer/virement/otp`, { body: { PhoneNumber: p.phone } });
    const conf = await call('TransfertVirementConfirmation (Wallet 3.28.3)', 'POST', `${WALLET_V1}/wallet/transfer/virement`, {
      query: { step: 'confirmation' },
      body: { mobileNumber: p.phone, ContractId: p.contractId, Otp: SANDBOX_OTP, referenceId: sim[0]?.referenceId, destinationPhone: p.phone, fees: '0', Amount: String(p.amount), RIB: p.rib, NumBeneficiaire: p.phone, DestinationFirstName: p.firstName, DestinationLastName: p.lastName, Prenom: p.firstName },
    });
    return { reference: conf.reference as string };
  },
};

// ---------------------------------------------------------------------------
// Escrow moves (Mowqf merchant wallet)
// ---------------------------------------------------------------------------
export const escrowRails = {
  /** 3.25: create + activate Mowqf's merchant wallet (done once by the seed). */
  async createMowqfMerchant() {
    const pre = await call('MerchantCreation (Wallet 3.25.1)', 'POST', `${WALLET_V2}/merchants`, {
      body: { FirstName: 'Mowqf', LastName: 'SARL', MobileNumber: MOWQF.merchantPhone, Provider: 'IAM', CompanyName: MOWQF.merchantName, IdentificationDocumentType: 'CIN', IdentificationNumber: 'BK000001', City: 'Casablanca', Country: 'MAROC', MerchantCategory: 'Services', LegalStructure: 'SARL' },
    });
    const act = await call('MerchantActivation (Wallet 3.25.2)', 'POST', `${WALLET_V2}/merchant/activate`, { body: { Token: pre.token, Otp: SANDBOX_OTP } });
    return { contractId: act.contractId as string };
  },
  /** 3.16: individual employer pays the escrow from their CIH wallet. */
  async fundFromWallet(p: { contractId: string; phone: string; amount: number; note: string }) {
    const m = await mowqfMerchant();
    const sim = await call('WalletToMerchant simulation (Wallet 3.16.1)', 'POST', `${WALLET_V1}/wallet/Transfer/WalletToMerchant`, { query: { step: 'simulation' }, body: { clientNote: p.note, clientContractId: p.contractId, Amout: String(p.amount), clientPhoneNumber: p.phone, merchantPhoneNumber: m.phone } });
    await call('WalletToMerchantOTP (Wallet 3.16.2)', 'POST', `${WALLET_V1}/wallet/walletToMerchant/cash/out/otp`, { body: { phoneNumber: p.phone } });
    await call('WalletToMerchant confirmation (Wallet 3.16.3)', 'POST', `${WALLET_V1}/wallet/Transfer/WalletToMerchant`, {
      query: { step: 'confirmation' },
      body: { ClientPhoneNumber: p.phone, ClientContractId: p.contractId, OTP: SANDBOX_OTP, ReferenceId: sim.referenceId, DestinationPhone: m.phone, QrCode: null, MCC: null, AmountInputMode: null, fees: '0' },
    });
    return { reference: sim.referenceId as string };
  },
  /** 3.27: pay a worker (or refund an individual employer) from the escrow wallet. */
  async payOut(p: { phone: string; amount: number; note: string }) {
    const m = await mowqfMerchant();
    await call('MerchantToWallet simulation (Wallet 3.27.1)', 'POST', `${WALLET_V2}/merchant/merchantToWallet/simulation`, { body: { ContractId: m.contractId, Amount: String(p.amount), BeneficiaryPhoneNumber: p.phone } });
    await call('MerchantToWallet OTP SEND (Wallet 3.27.2)', 'POST', `${WALLET_V2}/merchant/otp/send`, { body: { phoneNumber: m.phone } });
    await call('MerchantToWallet OTP GET (Wallet 3.27.3)', 'POST', `${WALLET_V2}/merchant/otp/get`, { body: { phoneNumber: m.phone } });
    const conf = await call('MerchantToWallet confirmation (Wallet 3.27.4)', 'POST', `${WALLET_V2}/merchant/merchantToWallet/confirmation`, { body: { ContractId: m.contractId, BeneficiaryPhoneNumber: p.phone, Amount: String(p.amount), Otp: SANDBOX_OTP, ClientNote: p.note } });
    return { reference: conf.reference as string };
  },
  async mowqfBalance() {
    const m = await mowqfMerchant();
    return wallet.balance(m.contractId);
  },
};

// ---------------------------------------------------------------------------
// BaaS Pro/TPE (business employers)
// ---------------------------------------------------------------------------
export const baas = {
  submitKyb: (body: any) => call('SubmitKYB (BaaS 4.1.1)', 'POST', `${BAAS}/onboarding/kyb`, { body, idempotent: true }),
  submitKyc: (body: any) => call('SubmitKYC (BaaS 4.1.2)', 'POST', `${BAAS}/onboarding/kyc`, { body, idempotent: true }),
  verifyIdentity: (body: any) => call('VerifyIdentityProof (BaaS 4.1.3)', 'POST', `${BAAS}/identity/proof`, { body, idempotent: true }),
  sign: (body: any) => call('SignAgreement (BaaS 4.1.4)', 'POST', `${BAAS}/onboarding/esign`, { body, idempotent: true }),
  createAccount: (body: any) => call('CreateAccount (BaaS 4.2.1)', 'POST', `${BAAS}/accounts`, { body, idempotent: true }),
  balance: async (accountId: string) => {
    const r = await call('GetAccountBalance (BaaS 4.2.3)', 'GET', `${BAAS}/accounts/${accountId}/balance`);
    return Number(r.availableBalance?.value ?? 0);
  },
  /** 4.3.1 (+ 5.2.2 when above 10,000 MAD): business employer funds the escrow by instant transfer. */
  async fundEscrow(p: { debtorAccountId: string; amount: number; remittanceInfo: string; approverPersonId?: string }) {
    const rib = await getSetting(MOWQF.keys.merchantRib);
    const res = await call('CreateInstantPayment (BaaS 4.3.1)', 'POST', `${BAAS}/payments/instant`, {
      idempotent: true,
      body: { debtorAccountId: p.debtorAccountId, creditor: { name: MOWQF.merchantName, iban: `MA64${rib}` }, amount: { value: p.amount.toFixed(2), currency: 'MAD' }, remittanceInfo: p.remittanceInfo.slice(0, 140) },
    });
    let status = res.status as string;
    let approved = false;
    if (status === 'PENDING_APPROVAL') {
      const a = await call('ApprovePayment (BaaS 5.2.2)', 'POST', `${BAAS}/payments/${res.paymentId}/approval`, { body: { decision: 'APPROVE', approverPersonId: p.approverPersonId || 'per_OWNER', otp: SANDBOX_OTP, comment: 'Mowqf escrow' } });
      status = a.status;
      approved = true;
    }
    return { reference: res.paymentId as string, status, approved };
  },
  /** 5.1.1: pay by card through a CIH payment link (employer without a CIH account). */
  async fundByLink(p: { amount: number; description: string; reference: string }) {
    const accountId = await getSetting(MOWQF.keys.collectAccount);
    const link = await call('CreatePaymentLink (BaaS 5.1.1)', 'POST', `${BAAS}/payment-links`, { idempotent: true, body: { accountId, amount: { value: p.amount.toFixed(2), currency: 'MAD' }, description: p.description.slice(0, 120), reference: p.reference, allowedMethods: ['CARD', 'INSTANT_TRANSFER'] } });
    return { paymentLinkId: link.paymentLinkId as string, url: link.url as string };
  },
  /** Mock-only: simulates the card payment on the link page, then reads the status (5.1.2). */
  async completeLink(paymentLinkId: string) {
    if (MODE === 'mock') await call('Simulate card payment (mock only)', 'POST', `${BAAS}/payment-links/${paymentLinkId}/simulate-payment`);
    const s = await call('GetPaymentLink (BaaS 5.1.2)', 'GET', `${BAAS}/payment-links/${paymentLinkId}`);
    return { status: s.status as string };
  },
  subscribeWebhooks: (url: string) => call('CreateWebhookSubscription (BaaS 4.5.1)', 'POST', `${BAAS}/webhooks/subscriptions`, { body: { url, events: ['payment.status_changed', 'payment_link.paid', 'transaction.created'], description: 'Mowqf escrow' } }),
};

export const cihMode = MODE;
