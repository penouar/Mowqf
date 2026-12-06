// Stateful mock of the CIH Wallet API (v2.0.20) and BaaS Pro/TPE API (v1.0).
// Paths, field names and envelopes follow the hackathon PDFs. Unlike a static mock (Prism),
// balances are stored in the DB so money really moves between wallets during the demo.
import { and, desc, eq } from 'drizzle-orm';
import { db, mockBaasAccounts, mockBaasPayments, mockPaymentLinks, mockPending, mockTransactions, mockWallets } from '@/db';
import { BAAS_APPROVAL_THRESHOLD, BAAS_INSTANT_CAP, CIH_FEES, SANDBOX_OTP, WALLET_CAPS } from '@/lib/config';

export type MockRequest = { method: string; path: string; query: Record<string, string>; body: any; headers: Record<string, string> };
export type MockResponse = { status: number; body: any };

export const WALLET_V1 = '/gateway/external/wallets/1.0';
export const WALLET_V2 = '/gateway/external/wallets/2.0';
export const BAAS = '/gateway/external/baas-pro/1.0';
export const OAUTH = '/invoke/pub.apigateway.oauth2/getAccessToken';

const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
const hex = (n: number) => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
const fmt = (n: number) => n.toFixed(2);
const ok = (result: any, status = 200): MockResponse => ({ status, body: { result } });
const walletErr = (status: number, message: string): MockResponse => ({ status, body: { message, result: null } });
const baasErr = (status: number, code: string, message: string): MockResponse => ({
  status,
  body: { error: { code, message, requestId: `req_${hex(8)}`, details: [] } },
});
export const normPhone = (p: string) => {
  const d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('212')) return d;
  if (d.startsWith('0')) return '212' + d.slice(1);
  return '212' + d;
};

async function walletByPhone(phone: string) {
  return (await db.select().from(mockWallets).where(eq(mockWallets.phone, normPhone(phone))))[0];
}
async function walletByContract(contractId: string) {
  return (await db.select().from(mockWallets).where(eq(mockWallets.contractId, String(contractId || '').trim())))[0];
}
async function addTx(contractId: string, t: { type: string; sign: '+' | '-'; amount: number; fees?: number; counterparty?: string; clientNote?: string; reference: string }) {
  await db.insert(mockTransactions).values({ contractId, fees: 0, counterparty: '', clientNote: '', ...t });
}
async function setBalance(contractId: string, balance: number) {
  await db.update(mockWallets).set({ balance: +balance.toFixed(2) }).where(eq(mockWallets.contractId, contractId));
}
async function savePending(kind: string, payload: any, token = hex(32)) {
  await db.insert(mockPending).values({ token, kind, payload: JSON.stringify(payload) });
  return token;
}
async function takePending(token: string, kind: string) {
  const row = (await db.select().from(mockPending).where(and(eq(mockPending.token, String(token || '').trim()), eq(mockPending.kind, kind))))[0];
  if (!row || row.used) return null;
  await db.update(mockPending).set({ used: true }).where(eq(mockPending.token, row.token));
  return JSON.parse(row.payload);
}
const capOf = (level: string) => WALLET_CAPS[level] ?? 5000;
const otpRes = () => ok([{ codeOtp: SANDBOX_OTP }]);

// ---------------------------------------------------------------------------
// Wallet API
// ---------------------------------------------------------------------------
async function walletV1(r: MockRequest): Promise<MockResponse | null> {
  const p = r.path;
  const b = r.body || {};

  // 3.2 / 3.3 Pre-subscription + activation
  if (p === '/wallet' && r.query.state === 'precreate') {
    const phone = normPhone(b.phoneNumber);
    if (await walletByPhone(phone)) return walletErr(400, 'LE CLIENT EXISTE DEJA');
    const token = `TR${digits(16)}`;
    const contractId = `LAN${digits(15)}`;
    await db.insert(mockWallets).values({
      contractId, phone, type: 'CLIENT', level: '000', status: 'PRECREATED',
      firstName: b.clientFirstName || '', lastName: b.clientLastName || '', rib: `8537802${digits(17)}`, token,
    });
    return ok({ firstName: b.clientFirstName || 'Prenom', lastName: b.clientLastName || 'nom', mobileNumber: phone, provider: b.phoneOperator || 'IAM', agenceId: '211', channelId: 'P', productId: '000', productTypeId: '000', token });
  }
  if (p === '/wallet' && r.query.state === 'activate') {
    if (b.otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const w = (await db.select().from(mockWallets).where(eq(mockWallets.token, String(b.token || '').trim())))[0];
    if (!w) return walletErr(400, 'TOKEN INCONNU');
    await db.update(mockWallets).set({ status: 'ACTIVE' }).where(eq(mockWallets.contractId, w.contractId));
    return ok({ contractId: w.contractId, reference: '', level: '000', rib: w.rib });
  }
  // 3.7 Client info
  if (p === '/wallet/clientinfo') {
    const w = await walletByPhone(b.phoneNumber);
    if (!w) return walletErr(400, 'CLIENT INTROUVABLE');
    return ok({ phoneNumber: w.phone, tierFirstName: w.firstName, tierLastName: w.lastName, country: 'MAR', soldeCumule: fmt(w.balance), products: [{ contractId: w.contractId, level: w.level, name: 'CDP BASIC', phoneNumber: w.phone, rib: w.rib, solde: fmt(w.balance), statusId: '1', productTypeName: 'PARTICULIER' }] });
  }
  // 3.8 History
  if (p === '/wallet/operations') {
    const w = await walletByContract(r.query.contractid);
    if (!w) return walletErr(400, 'CONTRAT INTROUVABLE');
    const page = Math.max(1, Number(r.query.PageNumber || 1));
    const all = await db.select().from(mockTransactions).where(eq(mockTransactions.contractId, w.contractId)).orderBy(desc(mockTransactions.createdAt));
    const size = 50;
    const totalPage = Math.max(1, Math.ceil(all.length / size));
    return ok(all.slice((page - 1) * size, page * size).map((t) => ({
      amount: fmt(t.amount), Fees: fmt(t.fees), beneficiaryFirstName: t.counterparty, beneficiaryLastName: '', beneficiaryRIB: null,
      clientNote: t.clientNote, contractId: null, currency: 'MAD', date: t.createdAt.toISOString(), frais: [], referenceId: t.reference,
      sign: t.sign, srcDestNumber: '', status: '000', totalAmount: fmt(t.amount + t.fees), totalFrai: fmt(t.fees), type: t.type,
      isCanceled: false, isTierCashIn: false, totalPage,
    })));
  }
  // 3.9 Balance
  if (p === '/wallet/balance') {
    const w = await walletByContract(r.query.contractid);
    if (!w) return walletErr(400, 'CONTRAT INTROUVABLE');
    return ok({ balance: [{ value: fmt(w.balance).replace('.', ',') }] });
  }
  // 3.13 Upgrade to N2 / N3
  if (p === '/wallet/preupgrade' && r.query.step === 'simulation') {
    const w = await walletByContract(b.ContractId);
    if (!w) return walletErr(400, 'CONTRAT INTROUVABLE');
    return ok({ channelId: 'P', agenceId: '213', firstName: w.firstName, lastName: w.lastName, mobileNumber: w.phone, provider: 'IAM', documentType1: '01', legalId1: w.legalId ?? '', country: 'MAR', riB1: w.rib, productId: '001', productTypeId: '000', institutionId: '0001', distributeurId: '000106', productIdSource: '001', productIdDestination: '002', otp: '' });
  }
  if (p === '/wallet/active/client/otp') return otpRes();
  if (p === '/wallet/preupgrade' && r.query.step === 'confirmation') {
    if (b.otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const w = await walletByPhone(b.mobileNumber);
    if (!w) return walletErr(400, 'CLIENT INTROUVABLE');
    if (!b.legalId1) return walletErr(400, 'PIECE IDENTITE OBLIGATOIRE');
    const level = b.productIdDestination === '003' ? '3' : '2';
    await db.update(mockWallets).set({ level, legalId: b.legalId1, firstName: b.firstName || w.firstName, lastName: b.lastName || w.lastName }).where(eq(mockWallets.contractId, w.contractId));
    return ok({ contractId: w.contractId, level });
  }
  // 3.16 Wallet -> Merchant (employer funds the escrow from an individual wallet)
  if (p === '/wallet/Transfer/WalletToMerchant' && r.query.step === 'simulation') {
    const w = await walletByContract(b.clientContractId);
    const m = await walletByPhone(b.merchantPhoneNumber);
    if (!w || !m || m.type !== 'MERCHANT') return walletErr(400, 'CLIENT OU MARCHAND INTROUVABLE');
    const amount = Number(b.Amout ?? b.Amount);
    if (!(amount > 0)) return walletErr(400, 'MONTANT INVALIDE');
    if (w.balance < amount) return walletErr(400, 'SOLDE INSUFFISANT');
    const referenceId = digits(10);
    await savePending('W2M', { from: w.contractId, to: m.contractId, amount, note: b.clientNote || '' }, referenceId);
    return ok({ amount: String(amount), beneficiaryFirstName: m.firstName, beneficiaryLastName: m.lastName, clientNote: b.clientNote, referenceId, totalAmount: String(amount), totalFrai: String(CIH_FEES.walletToMerchant), type: 'TM', frais: [], isCanceled: false, isTierCashIn: false, isSwitch: false });
  }
  if (p === '/wallet/walletToMerchant/cash/out/otp') return otpRes();
  if (p === '/wallet/Transfer/WalletToMerchant' && r.query.step === 'confirmation') {
    if (b.OTP !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const pend = await takePending(b.ReferenceId, 'W2M');
    if (!pend) return walletErr(400, 'REFERENCE INCONNUE OU DEJA UTILISEE');
    const w = await walletByContract(pend.from);
    const m = await walletByContract(pend.to);
    if (w.balance < pend.amount) return walletErr(400, 'SOLDE INSUFFISANT');
    await setBalance(w.contractId, w.balance - pend.amount);
    await setBalance(m.contractId, m.balance + pend.amount);
    await addTx(w.contractId, { type: 'TM', sign: '-', amount: pend.amount, counterparty: `${m.firstName} ${m.lastName}`.trim(), clientNote: pend.note, reference: b.ReferenceId });
    await addTx(m.contractId, { type: 'TM', sign: '+', amount: pend.amount, counterparty: `${w.firstName} ${w.lastName}`.trim(), clientNote: pend.note, reference: b.ReferenceId });
    return ok({ item1: { value: (w.balance - pend.amount).toFixed(3), transactionReference: b.ReferenceId }, item2: '000', item3: 'Successful' });
  }
  // 3.22 Cardless ATM withdrawal
  if (p === '/wallet/cash/gab/out' && r.query.step === 'simulation') {
    const w = await walletByContract(b.ContractId);
    const amount = Number(b.Amount);
    if (!w) return walletErr(400, 'CONTRAT INTROUVABLE');
    if (!(amount > 0)) return walletErr(400, 'MONTANT INVALIDE');
    if (w.balance < amount + CIH_FEES.gab) return walletErr(400, 'SOLDE INSUFFISANT');
    const referenceId = digits(10);
    const token = await savePending('GAB', { contractId: w.contractId, amount, referenceId });
    return ok({ totalFrai: fmt(CIH_FEES.gab), feeDetails: `[{Nature:"COM",InvariantFee:${CIH_FEES.gab}.000,VariantFee:0.0000000}]`, token, totalAmount: amount + CIH_FEES.gab, referenceId });
  }
  if (p === '/wallet/cash/gab/otp') return otpRes();
  if (p === '/wallet/cash/gab/out' && r.query.step === 'confirmation') {
    if (b.Otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const pend = await takePending(b.Token, 'GAB');
    if (!pend) return walletErr(400, 'TOKEN INCONNU');
    const w = await walletByContract(pend.contractId);
    await setBalance(w.contractId, w.balance - pend.amount - CIH_FEES.gab);
    const ref = `0023011000${digits(13)}`;
    await addTx(w.contractId, { type: 'GAB', sign: '-', amount: pend.amount, fees: CIH_FEES.gab, clientNote: 'Retrait GAB sans carte', reference: ref });
    return ok({ fee: fmt(CIH_FEES.gab), feeDetails: null, token: b.Token, amount: pend.amount, transactionReference: '', cardId: w.contractId, transactionId: Number(digits(10)), transfertCihExpressReference: ref, redCode: null, greenCode: null });
  }
  // 3.11 Cash out at an agent
  if (p === '/wallet/cash/out' && r.query.step === 'simulation') {
    const w = await walletByPhone(b.phoneNumber);
    const amount = Number(b.amount);
    if (!w) return walletErr(400, 'CLIENT INTROUVABLE');
    if (w.balance < amount) return walletErr(400, 'SOLDE INSUFFISANT');
    const token = await savePending('CO', { contractId: w.contractId, amount });
    return ok({ Fees: fmt(CIH_FEES.cashOut), token, amountToCollect: amount, cashOut_Max: Math.floor(w.balance), cardId: w.contractId, transactionId: digits(21), feeDetail: '[]' });
  }
  if (p === '/wallet/cash/out/otp') return otpRes();
  if (p === '/wallet/cash/out' && r.query.step === 'confirmation') {
    if (b.otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const pend = await takePending(b.token, 'CO');
    if (!pend) return walletErr(400, 'TOKEN INCONNU');
    const w = await walletByContract(pend.contractId);
    await setBalance(w.contractId, w.balance - pend.amount);
    const ref = digits(10);
    await addTx(w.contractId, { type: 'CO', sign: '-', amount: pend.amount, clientNote: 'Cash out agent', reference: ref });
    return ok({ Fees: '0.0', token: b.token, amount: pend.amount, transactionReference: ref, cardId: w.contractId });
  }
  // 3.28 Transfer to a bank account (RIB)
  if (p === '/wallet/transfer/virement' && r.query.step === 'simulation') {
    const w = await walletByContract(b.ContractId);
    const amount = Number(b.Amount);
    if (!w) return walletErr(400, 'CONTRAT INTROUVABLE');
    if (!/^\d{24}$/.test(String(b.RIB || ''))) return walletErr(400, 'RIB INVALIDE (24 CHIFFRES)');
    if (w.balance < amount) return walletErr(400, 'SOLDE INSUFFISANT');
    const referenceId = digits(10);
    await savePending('VIR', { contractId: w.contractId, amount, rib: b.RIB }, referenceId);
    // referenceId is not in the documented simulation response; we add it so confirmation can reference it.
    return ok([{ frais: '0', fraisSms: null, totalAmountWithFee: String(amount), fraisInclus: false, montantFrais: 0, montantFraisTotal: 0, montantTVA: 0, referenceId }]);
  }
  if (p === '/wallet/transfer/virement/otp') return ok(SANDBOX_OTP);
  if (p === '/wallet/transfer/virement' && r.query.step === 'confirmation') {
    if (b.Otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const pend = await takePending(b.referenceId, 'VIR');
    if (!pend) return walletErr(400, 'REFERENCE INCONNUE');
    const w = await walletByContract(pend.contractId);
    await setBalance(w.contractId, w.balance - pend.amount);
    const ref = digits(12);
    await addTx(w.contractId, { type: 'VIR', sign: '-', amount: pend.amount, counterparty: `RIB ${String(pend.rib).slice(-4)}`, clientNote: 'Virement vers compte CIH', reference: ref });
    return ok({ contractId: w.contractId, reference: ref });
  }
  return null;
}

async function walletV2(r: MockRequest): Promise<MockResponse | null> {
  const p = r.path;
  const b = r.body || {};
  // 3.25 Merchant wallet creation + activation (Mowqf's escrow wallet)
  if (p === '/merchants') {
    const phone = normPhone(b.MobileNumber);
    if (await walletByPhone(phone)) return walletErr(400, 'MARCHAND EXISTE DEJA');
    const token = `ME${digits(16)}`;
    await db.insert(mockWallets).values({ contractId: `LAN${digits(15)}`, phone, type: 'MERCHANT', level: '3', status: 'PRECREATED', firstName: b.CompanyName || b.FirstName || 'Mowqf', lastName: b.LastName || '', rib: `8537802${digits(17)}`, token });
    return ok({ token });
  }
  if (p === '/merchant/activate') {
    if (b.Otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const w = (await db.select().from(mockWallets).where(eq(mockWallets.token, String(b.Token || ''))))[0];
    if (!w) return walletErr(400, 'TOKEN INCONNU');
    await db.update(mockWallets).set({ status: 'ACTIVE' }).where(eq(mockWallets.contractId, w.contractId));
    return ok({ contractId: w.contractId });
  }
  // 3.27 Merchant -> Wallet (wage payout from the escrow to the worker)
  if (p === '/merchant/merchantToWallet/simulation') {
    const m = await walletByContract(b.ContractId);
    const w = await walletByPhone(b.BeneficiaryPhoneNumber);
    const amount = Number(b.Amount);
    if (!m || m.type !== 'MERCHANT') return walletErr(400, 'MARCHAND INTROUVABLE');
    if (!w) return walletErr(400, 'BENEFICIAIRE INTROUVABLE');
    if (m.balance < amount) return walletErr(400, 'SOLDE MARCHAND INSUFFISANT');
    if (w.balance + amount > capOf(w.level)) return walletErr(400, `PLAFOND WALLET DEPASSE (${capOf(w.level)} MAD)`);
    return ok({ amount, feeAmount: CIH_FEES.merchantToWallet });
  }
  if (p === '/merchant/otp/send') return ok('');
  if (p === '/merchant/otp/get') return otpRes();
  if (p === '/merchant/merchantToWallet/confirmation') {
    if (b.Otp !== SANDBOX_OTP) return walletErr(400, 'OTP INVALIDE');
    const m = await walletByContract(b.ContractId);
    const w = await walletByPhone(b.BeneficiaryPhoneNumber);
    const amount = Number(b.Amount);
    if (!m || !w) return walletErr(400, 'COMPTE INTROUVABLE');
    if (m.balance < amount) return walletErr(400, 'SOLDE MARCHAND INSUFFISANT');
    if (w.balance + amount > capOf(w.level)) return walletErr(400, `PLAFOND WALLET DEPASSE (${capOf(w.level)} MAD)`);
    const reference = digits(12);
    await setBalance(m.contractId, m.balance - amount);
    await setBalance(w.contractId, w.balance + amount);
    await addTx(m.contractId, { type: 'MW', sign: '-', amount, counterparty: `${w.firstName} ${w.lastName}`.trim(), clientNote: b.ClientNote || 'Mowqf', reference });
    await addTx(w.contractId, { type: 'MW', sign: '+', amount, counterparty: m.firstName, clientNote: b.ClientNote || 'Mowqf', reference });
    return ok({ contractId: null, reference, transferAmount: amount });
  }
  return null;
}

// ---------------------------------------------------------------------------
// BaaS Pro/TPE API
// ---------------------------------------------------------------------------
const money = (v: number) => ({ value: fmt(v), currency: 'MAD' });
const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

async function baas(r: MockRequest): Promise<MockResponse | null> {
  const p = r.path;
  const b = r.body || {};
  const needsIdem = r.method === 'POST' && /^\/(onboarding\/kyb|onboarding\/kyc|identity\/proof|onboarding\/esign|accounts|payments\/instant|payment-links)$/.test(p);
  if (needsIdem && !r.headers['idempotency-key']) return baasErr(400, 'INVALID_REQUEST', 'En-tête Idempotency-Key obligatoire');

  if (p === '/onboarding/kyb' && r.method === 'POST') {
    if (!b.legalName || !/^\d{15}$/.test(String(b.ice || ''))) return baasErr(422, 'VALIDATION_ERROR', 'legalName et ice (15 chiffres) obligatoires');
    return ok({ onboardingId: `onb_${hex(8)}`, status: 'PENDING_KYC', companyChecks: { iceFormat: 'VALID', registryMatch: 'MATCH', sanctionsScreening: 'CLEAR' }, nextStep: 'SUBMIT_KYC', createdAt: nowIso() }, 201);
  }
  if (p === '/onboarding/kyc' && r.method === 'POST') {
    const persons = (b.persons || []) as any[];
    const total = persons.filter((x) => x.role !== 'MANDATAIRE').reduce((s, x) => s + Number(x.ownershipPercent || 0), 0);
    if (total < 100) return baasErr(422, 'UBO_INCOMPLETE', 'Bénéficiaires effectifs incomplets (détention > 25 % non déclarée)');
    return ok({ onboardingId: b.onboardingId, status: 'PENDING_IDENTITY', persons: persons.map((x, i) => ({ personId: `per_${hex(8)}${i}`, role: x.role, status: 'PENDING_IDENTITY_PROOF', sanctionsScreening: 'CLEAR' })), beneficialOwnershipCoverage: total }, 201);
  }
  if (p === '/identity/proof' && r.method === 'POST') {
    if (!b.selfieImage || !b.documentFrontImage) return baasErr(422, 'VALIDATION_ERROR', 'selfieImage et documentFrontImage obligatoires');
    return ok({ personId: b.personId, status: 'VERIFIED', faceMatchScore: 0.94, livenessCheck: 'PASSED', documentCheck: 'AUTHENTIC', verifiedAt: nowIso() });
  }
  if (p === '/onboarding/esign' && r.method === 'POST') {
    if (b.otp !== SANDBOX_OTP) return baasErr(422, 'OTP_INVALID', 'OTP invalide ou expiré');
    return ok({ onboardingId: b.onboardingId, signatureId: `sig_${hex(6)}`, status: 'COMPLETED', signedDocuments: (b.documents || []).map((t: string) => ({ type: t, version: '2026.1' })), signedAt: nowIso() });
  }
  if (p === '/accounts' && r.method === 'POST') {
    const rib = `230780${digits(18)}`;
    const accountId = `acc_${hex(8)}`;
    await db.insert(mockBaasAccounts).values({ accountId, onboardingId: b.onboardingId, label: b.label || 'Compte pro', iban: `MA64${rib}`, rib, merchantId: b.merchantEnabled ? `mch_${hex(8)}` : null, balance: 0 });
    return ok({ accountId, status: 'ACTIVE', rib, iban: `MA64${rib}`, currency: 'MAD', label: b.label, merchantId: b.merchantEnabled ? `mch_${hex(8)}` : null, openedAt: nowIso() }, 201);
  }
  const bal = p.match(/^\/accounts\/([^/]+)\/balance$/);
  if (bal && r.method === 'GET') {
    const a = (await db.select().from(mockBaasAccounts).where(eq(mockBaasAccounts.accountId, bal[1])))[0];
    if (!a) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Ressource introuvable');
    return ok({ accountId: a.accountId, availableBalance: money(a.balance), bookedBalance: money(a.balance), authorizedOverdraft: money(0), asOf: nowIso() });
  }
  // 4.3.1 Instant payment (business employer funds the escrow)
  if (p === '/payments/instant' && r.method === 'POST') {
    const key = r.headers['idempotency-key'];
    const prev = (await db.select().from(mockBaasPayments).where(eq(mockBaasPayments.idempotencyKey, key)))[0];
    if (prev) return ok({ paymentId: prev.paymentId, type: 'INSTANT', status: prev.status, amount: money(prev.amount), fees: money(0) }, 201);
    const a = (await db.select().from(mockBaasAccounts).where(eq(mockBaasAccounts.accountId, b.debtorAccountId)))[0];
    if (!a) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Compte débité introuvable');
    const amount = Number(b.amount?.value);
    if (!(amount > 0)) return baasErr(422, 'VALIDATION_ERROR', 'amount.value invalide');
    if (amount > BAAS_INSTANT_CAP) return baasErr(422, 'LIMIT_EXCEEDED', `Plafond de virement instantané dépassé (${BAAS_INSTANT_CAP} MAD)`);
    if (a.balance < amount) return baasErr(422, 'INSUFFICIENT_FUNDS', 'Provision insuffisante');
    const paymentId = `pay_${hex(6)}`;
    const pending = amount > BAAS_APPROVAL_THRESHOLD;
    await db.insert(mockBaasPayments).values({ paymentId, debtorAccountId: a.accountId, creditorName: b.creditor?.name || '', creditorIban: b.creditor?.iban || '', amount, status: pending ? 'PENDING_APPROVAL' : 'EXECUTED', idempotencyKey: key, remittanceInfo: b.remittanceInfo || '' });
    if (pending) return ok({ paymentId, type: 'INSTANT', status: 'PENDING_APPROVAL', amount: money(amount), fees: money(0), createdAt: nowIso() }, 202);
    await executePayment(paymentId);
    return ok({ paymentId, type: 'INSTANT', status: 'EXECUTED', amount: money(amount), fees: money(0), creditor: b.creditor, createdAt: nowIso(), executedAt: nowIso() }, 201);
  }
  const appr = p.match(/^\/payments\/([^/]+)\/approval$/);
  if (appr && r.method === 'POST') {
    const pay = (await db.select().from(mockBaasPayments).where(eq(mockBaasPayments.paymentId, appr[1])))[0];
    if (!pay) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Ressource introuvable');
    if (pay.status !== 'PENDING_APPROVAL') return baasErr(422, 'PAYMENT_NOT_PENDING', "Le paiement n'est pas en attente d'approbation");
    if (b.otp !== SANDBOX_OTP) return baasErr(422, 'OTP_INVALID', 'OTP invalide ou expiré');
    if (b.decision === 'REJECT') {
      await db.update(mockBaasPayments).set({ status: 'REJECTED' }).where(eq(mockBaasPayments.paymentId, pay.paymentId));
      return ok({ paymentId: pay.paymentId, status: 'REJECTED' });
    }
    const res = await executePayment(pay.paymentId);
    if (res) return res;
    return ok({ paymentId: pay.paymentId, status: 'EXECUTED', approval: { decision: 'APPROVE', approverPersonId: b.approverPersonId, decidedAt: nowIso() } });
  }
  const getPay = p.match(/^\/payments\/([^/]+)$/);
  if (getPay && r.method === 'GET') {
    const pay = (await db.select().from(mockBaasPayments).where(eq(mockBaasPayments.paymentId, getPay[1])))[0];
    if (!pay) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Ressource introuvable');
    return ok({ paymentId: pay.paymentId, type: 'INSTANT', status: pay.status, amount: money(pay.amount), debtorAccountId: pay.debtorAccountId, creditor: { name: pay.creditorName, iban: pay.creditorIban }, remittanceInfo: pay.remittanceInfo });
  }
  // 5.1.1 Payment link (employer without a CIH account pays by card)
  if (p === '/payment-links' && r.method === 'POST') {
    const paymentLinkId = `plk_${hex(4)}`;
    await db.insert(mockPaymentLinks).values({ paymentLinkId, accountId: b.accountId, amount: Number(b.amount?.value), description: b.description || '', reference: b.reference || '' });
    return ok({ paymentLinkId, status: 'ACTIVE', url: `https://pay.sandbox.test/l/${paymentLinkId}`, amount: b.amount, expiresAt: b.expiresAt || null, createdAt: nowIso() }, 201);
  }
  const plk = p.match(/^\/payment-links\/([^/]+)$/);
  if (plk && r.method === 'GET') {
    const l = (await db.select().from(mockPaymentLinks).where(eq(mockPaymentLinks.paymentLinkId, plk[1])))[0];
    if (!l) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Ressource introuvable');
    return ok({ paymentLinkId: l.paymentLinkId, status: l.status, amount: money(l.amount), reference: l.reference, payments: l.status === 'PAID' ? [{ method: 'CARD', amount: money(l.amount), paidAt: nowIso(), transactionId: `trx_${hex(4)}` }] : [] });
  }
  // Mock-only helper (not in the CIH docs): simulates the customer paying the link by card.
  const plkPay = p.match(/^\/payment-links\/([^/]+)\/simulate-payment$/);
  if (plkPay && r.method === 'POST') {
    const l = (await db.select().from(mockPaymentLinks).where(eq(mockPaymentLinks.paymentLinkId, plkPay[1])))[0];
    if (!l) return baasErr(404, 'RESOURCE_NOT_FOUND', 'Ressource introuvable');
    if (l.status === 'PAID') return ok({ paymentLinkId: l.paymentLinkId, status: 'PAID' });
    await db.update(mockPaymentLinks).set({ status: 'PAID' }).where(eq(mockPaymentLinks.paymentLinkId, l.paymentLinkId));
    await creditByAccountId(l.accountId, l.amount, `Lien ${l.paymentLinkId}`);
    return ok({ paymentLinkId: l.paymentLinkId, status: 'PAID', event: 'payment_link.paid' });
  }
  if (p === '/webhooks/subscriptions' && r.method === 'POST') {
    return ok({ subscriptionId: `whs_${hex(4)}`, status: 'ACTIVE', events: b.events, signingSecret: 'whsec_sandbox_9f2c4e7a1b', createdAt: nowIso() }, 201);
  }
  return null;
}

/** Money from a BaaS payment lands on the creditor: a mock wallet (matched by RIB) or a BaaS account (by IBAN). */
async function executePayment(paymentId: string): Promise<MockResponse | null> {
  const pay = (await db.select().from(mockBaasPayments).where(eq(mockBaasPayments.paymentId, paymentId)))[0];
  const a = (await db.select().from(mockBaasAccounts).where(eq(mockBaasAccounts.accountId, pay.debtorAccountId)))[0];
  if (a.balance < pay.amount) return baasErr(422, 'INSUFFICIENT_FUNDS', 'Provision insuffisante');
  await db.update(mockBaasAccounts).set({ balance: +(a.balance - pay.amount).toFixed(2) }).where(eq(mockBaasAccounts.accountId, a.accountId));
  await db.update(mockBaasPayments).set({ status: 'EXECUTED' }).where(eq(mockBaasPayments.paymentId, paymentId));
  const rib = pay.creditorIban.replace(/^MA\d{2}/, '');
  const w = (await db.select().from(mockWallets).where(eq(mockWallets.rib, rib)))[0];
  if (w) {
    await setBalance(w.contractId, w.balance + pay.amount);
    await addTx(w.contractId, { type: 'CI', sign: '+', amount: pay.amount, counterparty: a.label, clientNote: pay.remittanceInfo, reference: paymentId });
  } else {
    const c = (await db.select().from(mockBaasAccounts).where(eq(mockBaasAccounts.iban, pay.creditorIban)))[0];
    if (c) await db.update(mockBaasAccounts).set({ balance: +(c.balance + pay.amount).toFixed(2) }).where(eq(mockBaasAccounts.accountId, c.accountId));
  }
  return null;
}

/** Payment-link money goes to the merchant behind `accountId` (a BaaS account or, for Mowqf, its merchant wallet). */
async function creditByAccountId(accountId: string, amount: number, note: string) {
  const a = (await db.select().from(mockBaasAccounts).where(eq(mockBaasAccounts.accountId, accountId)))[0];
  if (!a) return;
  // Mowqf's collection account settles into its escrow merchant wallet (same RIB).
  const w = (await db.select().from(mockWallets).where(eq(mockWallets.rib, a.rib)))[0];
  if (w) {
    await setBalance(w.contractId, w.balance + amount);
    await addTx(w.contractId, { type: 'CI', sign: '+', amount, clientNote: note, reference: digits(10) });
  } else {
    await db.update(mockBaasAccounts).set({ balance: +(a.balance + amount).toFixed(2) }).where(eq(mockBaasAccounts.accountId, a.accountId));
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
export async function handleMock(req: MockRequest): Promise<MockResponse> {
  const headers = Object.fromEntries(Object.entries(req.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  const full = req.path;
  try {
    if (full === OAUTH) {
      return { status: 200, body: { access_token: `mock_${hex(48).toLowerCase()}`, token_type: 'Bearer', expires_in: 3600, scope: 'WalletScope accounts:read payments:write' } };
    }
    if (!headers['authorization']?.startsWith('Bearer ')) {
      return full.startsWith(BAAS) ? baasErr(401, 'UNAUTHORIZED', 'Jeton OAuth2 absent, expiré ou invalide') : walletErr(401, 'UNAUTHORIZED');
    }
    let res: MockResponse | null = null;
    if (full.startsWith(WALLET_V1)) res = await walletV1({ ...req, headers, path: full.slice(WALLET_V1.length) });
    else if (full.startsWith(WALLET_V2)) res = await walletV2({ ...req, headers, path: full.slice(WALLET_V2.length) });
    else if (full.startsWith(BAAS)) res = await baas({ ...req, headers, path: full.slice(BAAS.length) });
    return res ?? { status: 404, body: { error: { code: 'RESOURCE_NOT_FOUND', message: `Mock: route inconnue ${req.method} ${full}` } } };
  } catch (e: any) {
    return { status: 500, body: { error: { code: 'INTERNAL_ERROR', message: e?.message || 'Erreur interne' } } };
  }
}
