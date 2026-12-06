'use client';
// Client-side helpers: fetch wrapper, SWR hooks with polling (live updates between the two phones).
import useSWR, { mutate as globalMutate } from 'swr';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T = any>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json' },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code || 'ERROR', data?.error?.message || `HTTP ${res.status}`);
  return data as T;
}

const fetcher = (url: string) => api(url);

/** Polls every 2.5 s so the employer and worker phones stay in sync during the demo. */
export function useApi<T = any>(url: string | null, refreshMs = 2500) {
  return useSWR<T>(url, fetcher, { refreshInterval: refreshMs, revalidateOnFocus: true, dedupingInterval: 800 });
}

export const refreshAll = () => globalMutate(() => true);

export const mad = (n: number | null | undefined, digits = 0) =>
  `${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;

export type Config = {
  bulkThreshold: number; launchOffer: 'all' | 'bulk' | 'none'; services: { id: string; icon: string; ar: string; fr: string; wage: number; isFarm?: boolean }[];
  hours: { hours: number; start: string; end: string }[]; smag: number; smigHourly: number; backupFee: number; backupToWorker: number; backupToMowqf: number;
  transportPerWorkerDay: number; disputeWindowMinutes: number; leadTime: { bulk: number; occasional: number }; chips: { id: string; ar: string; fr: string }[];
  aiEnabled: boolean; cihMode: string;
};
export const useConfig = () => useSWR<Config>('/api/config', fetcher, { revalidateOnFocus: false });

/** Downscale a photo before upload (CIN / selfie) to keep requests small. */
export function shrinkImage(file: File, max = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
