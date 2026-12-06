import { route } from '@/lib/api';
import { wallet } from '@/lib/cih/client';
import { tierOf } from '@/lib/scoring';
import { WALLET_CAPS } from '@/lib/config';

// "My money": balance + history from CIH, and the income record built from wage payouts.
export const GET = route(async ({ user }) => {
  if (!user.walletContractId) return { balance: 0, history: [], income: null };
  const [balance, history] = await Promise.all([wallet.balance(user.walletContractId), wallet.history(user.walletContractId)]);
  const wages = history.filter((h) => h.sign === '+' && h.type === 'MW');
  const total = wages.reduce((s, h) => s + h.amount, 0);
  const dates = wages.map((h) => new Date(h.date).getTime());
  const months = dates.length ? Math.max(1, Math.round((Math.max(...dates) - Math.min(...dates)) / (30 * 864e5)) + 1) : 0;
  return {
    balance, cap: WALLET_CAPS['2'], level: user.walletLevel, rib: user.rib, history: history.slice(0, 30),
    income: { total, payments: wages.length, months, averagePerMonth: months ? Math.round(total / months) : 0, jobsDone: user.jobsDone, rating: user.ratingCount ? user.ratingAvg : null },
    tier: tierOf(user.loyaltyPoints), points: user.loyaltyPoints,
  };
}, 'WORKER');
