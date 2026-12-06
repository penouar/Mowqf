// Job card = the "contract" the worker sees and that support uses in disputes.
// Built from structured fields so it can always be shown in Darija, even without AI.
import { HOURS_OPTIONS, serviceById } from './config';

export type JobCard = { summary: string; requirements: string[]; doneMeans: string };

/** One-tap requirement chips the assistant suggests when they are missing from the description. */
export const REQUIREMENT_CHIPS = [
  { id: 'hours', ar: 'الساعات محددة', fr: 'Horaires précisés', test: /(\d{1,2}[:h]\d{0,2})|ساع|heure|matin|الصباح|العشية/i },
  { id: 'tools', ar: 'العدة متوفرة', fr: 'Outils fournis', test: /outil|matériel|materiel|عدة|العدة|أدوات|الماتيريال|صباغة متوفرة/i },
  { id: 'meal', ar: 'وجبة الغداء موفرة', fr: 'Repas fourni', test: /repas|déjeuner|dejeuner|غدا|الغدا|ماكلة|وجبة/i },
  { id: 'transport', ar: 'النقل موفّر', fr: 'Transport fourni', test: /transport|navette|نقل|طوموبيل|كار/i },
  { id: 'safety', ar: 'معدات السلامة موفرة', fr: 'Équipements de sécurité fournis', test: /sécurité|securite|casque|gants|سلامة|كاسك|ليكوان/i },
  { id: 'water', ar: 'الما والظل متوفرين', fr: 'Eau et ombre sur place', test: /eau|ombre|الما|الظل/i },
];

const DONE_MEANS: Record<string, { ar: string; fr: string }> = {
  electrician: { ar: 'كل الضو والبريزات خدامين ومجربين فكل البيوت', fr: 'Toutes les lumières et prises testées et fonctionnelles' },
  plumber: { ar: 'ما بقاش التسريب والما خدام مزيان', fr: "Plus aucune fuite, l'eau circule normalement" },
  painter: { ar: 'الحيوط مصبوغين جوج طبقات ونقيين', fr: 'Murs peints en deux couches, chantier propre' },
  mason: { ar: 'الحيط مبني ومستاوي حسب القياس', fr: 'Mur monté, droit et aux dimensions prévues' },
  tiler: { ar: 'الزليج مركب ومستاوي والجوانط معمرين', fr: 'Carrelage posé, de niveau, joints faits' },
  carpenter: { ar: 'البيبان أو الأثاث مركبين وكيتسدو مزيان', fr: 'Portes ou meubles montés et qui ferment bien' },
  carrier: { ar: 'كل السلعة تنقلات بلا ضرر', fr: 'Toute la marchandise déplacée sans dommage' },
  cleaning: { ar: 'الدار نقية كاملة حسب اللائحة', fr: 'Logement entièrement nettoyé selon la liste' },
  garden: { ar: 'الحشيش مقطوع والزبل مجموع', fr: 'Herbe coupée, déchets verts évacués' },
  farm: { ar: 'الجني تسالى فالمساحة المحددة', fr: 'Récolte terminée sur la parcelle prévue' },
  moving: { ar: 'كل الحوايج وصلو للدار الجديدة بلا ضرر', fr: 'Tout est livré au nouveau logement sans casse' },
  labour: { ar: 'الخدمة المطلوبة سالات حسب الوصف', fr: 'Tâche terminée conformément à la description' },
};

export const defaultDoneMeans = (category: string, lang: 'ar' | 'fr') => (DONE_MEANS[category] ?? DONE_MEANS.labour)[lang];

export function missingChips(description: string) {
  return REQUIREMENT_CHIPS.filter((c) => !c.test.test(description || ''));
}

export function hoursLabel(hours: number) {
  const h = HOURS_OPTIONS.find((o) => o.hours === hours) ?? HOURS_OPTIONS[0];
  return `${h.start} - ${h.end}`;
}

/** Rule-based job card in the employer's language. */
export function buildCard(p: { category: string; description: string; lang: 'ar' | 'fr'; chips: string[]; doneMeans?: string; hours: number }): JobCard {
  const svc = serviceById(p.category);
  const chips = REQUIREMENT_CHIPS.filter((c) => p.chips.includes(c.id)).map((c) => (c.id === 'hours' ? `${p.lang === 'ar' ? 'الساعات' : 'Horaires'}: ${hoursLabel(p.hours)}` : c[p.lang]));
  const desc = (p.description || '').trim().replace(/\s+/g, ' ');
  const summary = `${p.lang === 'ar' ? svc.ar : svc.fr}${desc ? ' · ' + desc : ''}`;
  return { summary, requirements: chips, doneMeans: p.doneMeans || defaultDoneMeans(p.category, p.lang) };
}

/** Rule-based Darija card for workers (used when the description is French and no AI key is set). */
export function darijaCardFallback(p: { category: string; card: JobCard; lang: 'ar' | 'fr'; chips: string[]; hours: number; description: string }): JobCard {
  if (p.lang === 'ar') return p.card;
  const svc = serviceById(p.category);
  const reqs = REQUIREMENT_CHIPS.filter((c) => p.chips.includes(c.id)).map((c) => (c.id === 'hours' ? `الساعات: ${hoursLabel(p.hours)}` : c.ar));
  return { summary: `${svc.ar} · ${svc.ar === 'الفلاحة' ? 'خدمة الفلاحة' : 'خدمة'} حسب الوصف ديال المشغل`, requirements: reqs, doneMeans: defaultDoneMeans(p.category, 'ar') };
}

export const parseCard = (s: string): JobCard => {
  try {
    const c = JSON.parse(s || '{}');
    return { summary: c.summary || '', requirements: Array.isArray(c.requirements) ? c.requirements : [], doneMeans: c.doneMeans || '' };
  } catch {
    return { summary: '', requirements: [], doneMeans: '' };
  }
};
