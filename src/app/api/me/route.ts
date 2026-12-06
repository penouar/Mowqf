import { route } from '@/lib/api';
import { tierOf } from '@/lib/scoring';
import { maskName } from '@/lib/jobs';

export const GET = route(async ({ user: u }) => ({
  id: u.id, role: u.role, name: u.name, short: maskName(u.name), phone: u.phone, cin: u.cin, kycStatus: u.kycStatus, city: u.city,
  lat: u.lat, lng: u.lng, walletLevel: u.walletLevel, hasWallet: !!u.walletContractId, rib: u.rib, isBusiness: u.isBusiness, businessName: u.businessName,
  baasAccountId: u.baasAccountId, kybStep: u.kybStep, skills: JSON.parse(u.skills || '[]'), rating: u.ratingCount ? u.ratingAvg : null, ratingCount: u.ratingCount,
  jobsDone: u.jobsDone, onTimeRate: u.onTimeRate, loyaltyPoints: u.loyaltyPoints, tier: tierOf(u.loyaltyPoints),
}));
