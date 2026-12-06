// Account creation: KYC (CIN + selfie, simulated OCR/liveness) + CIH wallet N1 -> N2,
// and the 5-step BaaS onboarding for business employers.
import { eq } from 'drizzle-orm';
import { db, users, User, mockBaasAccounts } from '@/db';
import { AppError } from './api';
import { baas, wallet } from './cih/client';
import { normPhone } from './cih/mock';
import { getSetting, setSetting } from './settings';
import { SANDBOX_OTP } from './config';

export async function registerUser(p: {
  role: 'WORKER' | 'EMPLOYER'; name: string; phone: string; cin: string; cinScan?: string;
  lat?: number; lng?: number; city?: string; skills?: string[]; isBusiness?: boolean; businessName?: string; isDemo?: boolean;
}) {
  const phone = normPhone(p.phone);
  if ((await db.select().from(users).where(eq(users.phone, phone)))[0]) throw new AppError(409, 'PHONE_TAKEN', 'This phone number already has an account');
  const [firstName, ...rest] = p.name.trim().split(/\s+/);
  const lastName = rest.join(' ') || firstName;
  let walletContractId: string | null = null;
  let walletLevel: string | null = null;
  if (p.role === 'WORKER' || !p.isBusiness) {
    const w = await wallet.create({ phone, firstName, lastName });
    await wallet.upgradeN2({ contractId: w.contractId, phone, firstName, lastName, cin: p.cin, cinScan: p.cinScan });
    walletContractId = w.contractId;
    walletLevel = 'N2';
  }
  const [u] = await db.insert(users).values({
    role: p.role, name: p.name.trim(), phone, cin: p.cin.toUpperCase(), kycStatus: 'VERIFIED',
    lat: p.lat ?? 33.5731, lng: p.lng ?? -7.5898, city: p.city || 'الدار البيضاء',
    walletContractId, walletLevel, skills: JSON.stringify(p.skills ?? []),
    isBusiness: !!p.isBusiness, businessName: p.businessName ?? null, isDemo: !!p.isDemo,
  }).returning();
  return u;
}

export const KYB_STEPS = ['SubmitKYB', 'SubmitKYC', 'VerifyIdentityProof', 'SignAgreement', 'CreateAccount'] as const;

/** Runs the next BaaS onboarding step for a business employer (1..5). */
export async function nextKybStep(u: User, input: { legalName?: string; ice?: string } = {}) {
  const key = `kyb.${u.id}`;
  const state = JSON.parse((await getSetting(key)) || '{}');
  const step = u.kybStep + 1;
  const [firstName, ...rest] = u.name.split(/\s+/);
  if (step === 1) {
    const r = await baas.submitKyb({
      legalName: input.legalName || u.businessName || `${u.name} SARL`, legalForm: 'SARL', ice: input.ice || '002384910000042', rcNumber: '19482', rcCourt: 'Casablanca',
      taxId: '40123456', creationDate: '2019-04-01', activity: { code: 'AGRICULTURE', label: 'Exploitation agricole' }, address: { line1: 'Route de Berrechid', city: 'Berrechid' }, employees: 12,
    });
    state.onboardingId = r.onboardingId;
  } else if (step === 2) {
    const r = await baas.submitKyc({ onboardingId: state.onboardingId, persons: [{ role: 'DIRIGEANT', firstName, lastName: rest.join(' ') || firstName, birthDate: '1980-01-01', nationality: 'MA', idDocument: { type: 'CIN', number: u.cin || 'BK000000', expiryDate: '2031-01-01' }, ownershipPercent: 100, phoneNumber: u.phone, email: 'contact@example.ma' }] });
    state.personId = r.persons[0].personId;
  } else if (step === 3) {
    await baas.verifyIdentity({ personId: state.personId, selfieImage: 'selfie-base64', documentFrontImage: 'cin-front-base64', documentBackImage: 'cin-back-base64', livenessSessionId: `lvs_${u.id.slice(0, 6)}` });
  } else if (step === 4) {
    await baas.sign({ onboardingId: state.onboardingId, signerId: state.personId, documents: ['CGU', 'CONVENTION_COMPTE', 'CONDITIONS_TARIFAIRES'], otp: SANDBOX_OTP });
  } else if (step === 5) {
    const r = await baas.createAccount({ onboardingId: state.onboardingId, accountType: 'COMPTE_COURANT_PRO', currency: 'MAD', label: `Compte ${u.businessName || u.name}`, merchantEnabled: true });
    state.accountId = r.accountId;
    state.rib = r.rib;
    await db.update(users).set({ baasAccountId: r.accountId, isBusiness: true }).where(eq(users.id, u.id));
  } else {
    return { step: u.kybStep, done: true, state };
  }
  await setSetting(key, JSON.stringify(state));
  await db.update(users).set({ kybStep: step }).where(eq(users.id, u.id));
  return { step, done: step === 5, state };
}

/** Demo helper: CIH Pro accounts start empty in the mock; the seed deposits money on them. */
export async function depositBaas(accountId: string, amount: number) {
  await db.update(mockBaasAccounts).set({ balance: amount }).where(eq(mockBaasAccounts.accountId, accountId));
}
