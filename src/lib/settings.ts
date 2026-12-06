import { eq } from 'drizzle-orm';
import { db, settings } from '@/db';

export async function getSetting(key: string) {
  return (await db.select().from(settings).where(eq(settings.key, key)))[0]?.value ?? null;
}
export async function setSetting(key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
/** Mowqf's own CIH identities (created by the seed through the CIH API). */
export const MOWQF = {
  merchantPhone: '212522000000',
  merchantName: 'Mowqf SARL',
  keys: { merchantContract: 'mowqf.merchantContractId', merchantRib: 'mowqf.merchantRib', collectAccount: 'mowqf.collectAccountId' },
};
