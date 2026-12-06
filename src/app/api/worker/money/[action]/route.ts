import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, users } from '@/db';
import { AppError, body, route } from '@/lib/api';
import { wallet } from '@/lib/cih/client';
import { SANDBOX_OTP } from '@/lib/config';

// Withdraw options: cardless ATM (3.22), agent cash out (3.11), transfer to a CIH account (3.28), link RIB.
export const POST = route(async ({ req, user, params }) => {
  const b: any = await body(req);
  if (!user.walletContractId) throw new AppError(409, 'NO_WALLET', 'No wallet');
  if (params.action === 'link-rib') {
    const { rib } = z.object({ rib: z.string().regex(/^\d{24}$/, 'RIB = 24 digits') }).parse(b);
    await db.update(users).set({ rib }).where(eq(users.id, user.id));
    return { ok: true };
  }
  if (b.otp !== SANDBOX_OTP) throw new AppError(422, 'OTP_INVALID', 'Wrong OTP (sandbox: 123456)');
  const amount = z.number().positive().parse(Number(b.amount));
  if (params.action === 'atm') return wallet.atm({ contractId: user.walletContractId, phone: user.phone, amount });
  if (params.action === 'cashout') return wallet.cashOut({ phone: user.phone, amount });
  if (params.action === 'transfer') {
    const rib = b.rib || user.rib;
    if (!rib) throw new AppError(422, 'NO_RIB', 'Link your CIH account first');
    const [firstName, ...rest] = user.name.split(' ');
    return wallet.toBank({ contractId: user.walletContractId, phone: user.phone, amount, rib, firstName, lastName: rest.join(' ') || firstName });
  }
  throw new AppError(404, 'NOT_FOUND', 'Unknown action');
}, 'WORKER');
