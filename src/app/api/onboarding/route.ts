import { z } from 'zod';
import { AppError, body, errorResponse, json } from '@/lib/api';
import { registerUser } from '@/lib/onboarding';
import { setSession } from '@/lib/session';
import { SANDBOX_OTP } from '@/lib/config';

const schema = z.object({
  role: z.enum(['WORKER', 'EMPLOYER']), name: z.string().min(2), phone: z.string().min(9), otp: z.string(),
  cin: z.string().regex(/^[A-Za-z]{1,2}\d{3,7}$/, 'CIN format: 1-2 letters + digits'), cinScan: z.string().optional(), selfie: z.string().optional(),
  lat: z.number().optional(), lng: z.number().optional(), skills: z.array(z.string()).optional(), isBusiness: z.boolean().optional(), businessName: z.string().optional(),
});

// Sign-up: phone OTP + CIN scan + selfie (simulated OCR/liveness) -> CIH wallet N1 -> upgrade N2 -> session.
export async function POST(req: Request) {
  try {
    const b = schema.parse(await body(req));
    if (b.otp !== SANDBOX_OTP) throw new AppError(422, 'OTP_INVALID', 'Wrong code');
    if (!b.cinScan || !b.selfie) throw new AppError(422, 'KYC_MISSING', 'CIN photo and selfie are required');
    const u = await registerUser({ ...b, cinScan: b.cinScan.slice(0, 200) });
    await setSession(u.id);
    return json({ user: { id: u.id, role: u.role, walletContractId: u.walletContractId } });
  } catch (e) {
    return errorResponse(e);
  }
}
