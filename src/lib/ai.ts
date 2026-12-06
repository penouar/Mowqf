// AI helpers (server-side only). Two jobs, as decided in the brief:
//  1) Requirements assistant: find missing specs, rewrite vague wording, produce the job card.
//  2) Translate the job card to Darija (Arabic script) for workers.
// If ANTHROPIC_API_KEY is missing or the call fails/times out, we fall back to rule-based output,
// so the demo never breaks without internet.
import Anthropic from '@anthropic-ai/sdk';
import { serviceById } from './config';
import { buildCard, darijaCardFallback, JobCard, missingChips, REQUIREMENT_CHIPS, defaultDoneMeans } from './jobcard';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;

async function askJson<T>(system: string, user: string, timeoutMs = 12000): Promise<T | null> {
  if (!client) return null;
  try {
    const res = await Promise.race([
      client.messages.create({ model: MODEL, max_tokens: 800, system, messages: [{ role: 'user', content: user }] }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), timeoutMs)),
    ]);
    const text = (res as any).content?.map((c: any) => c.text || '').join('') || '';
    const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    return JSON.parse(json) as T;
  } catch (e) {
    console.warn('[ai] fallback:', (e as Error).message);
    return null;
  }
}

export type ImproveResult = { missing: { id: string; ar: string; fr: string }[]; card: JobCard; source: 'ai' | 'rules' };

export async function improveRequirements(p: { category: string; description: string; lang: 'ar' | 'fr'; hours: number; days: number; workers: number; wage: number }): Promise<ImproveResult> {
  const missing = missingChips(p.description).map(({ id, ar, fr }) => ({ id, ar, fr }));
  const svc = serviceById(p.category);
  const ai = await askJson<{ summary: string; doneMeans: string; missing?: string[] }>(
    `You help Moroccan employers write precise day-labour job requests for the Mowqf app. Reply ONLY with JSON: {"summary": string, "doneMeans": string, "missing": string[]}.
- "summary": a precise rewrite of the request (quantities, surfaces, tasks), max 30 words, in ${p.lang === 'ar' ? 'Moroccan Darija written in Arabic script' : 'French'}.
- "doneMeans": one measurable completion criterion used as the contract in disputes, same language.
- "missing": ids among ${REQUIREMENT_CHIPS.map((c) => c.id).join(', ')} that the request does not specify.`,
    `Service: ${svc.fr}. Hours/day: ${p.hours}. Days: ${p.days}. Workers: ${p.workers}. Daily wage: ${p.wage} MAD.\nRequest: """${p.description}"""`,
  );
  if (ai?.summary) {
    const ids = Array.isArray(ai.missing) ? ai.missing : missing.map((m) => m.id);
    return {
      missing: REQUIREMENT_CHIPS.filter((c) => ids.includes(c.id)).map(({ id, ar, fr }) => ({ id, ar, fr })),
      card: { summary: `${p.lang === 'ar' ? svc.ar : svc.fr} · ${ai.summary}`, requirements: [], doneMeans: ai.doneMeans || defaultDoneMeans(p.category, p.lang) },
      source: 'ai',
    };
  }
  return { missing, card: buildCard({ ...p, chips: [] }), source: 'rules' };
}

/** Darija version of the card for workers. Arabic-script input is kept as is. */
export async function toDarija(p: { category: string; card: JobCard; lang: 'ar' | 'fr'; chips: string[]; hours: number; description: string }): Promise<JobCard> {
  if (p.lang === 'ar') return p.card;
  const ai = await askJson<JobCard>(
    'Translate this job card from French to simple Moroccan Darija written in Arabic script, for workers with limited literacy. Short sentences, everyday words, keep numbers as digits. Reply ONLY with JSON {"summary": string, "requirements": string[], "doneMeans": string}.',
    JSON.stringify(p.card),
  );
  if (ai?.summary) return { summary: ai.summary, requirements: Array.isArray(ai.requirements) ? ai.requirements : [], doneMeans: ai.doneMeans || '' };
  return darijaCardFallback(p);
}

export const aiEnabled = () => !!client;
