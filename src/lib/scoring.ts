// Simple, explainable worker score (no AI): stars + completion + punctuality - no-shows.
export type Scorable = { ratingAvg: number; ratingCount: number; jobsDone: number; onTimeRate: number; noShows: number };

export function workerScore(w: Scorable, isFavorite = false) {
  const stars = w.ratingCount > 0 ? w.ratingAvg : 4.5; // newcomers get a fair default
  return stars * 20 + w.onTimeRate * 0.3 + Math.min(w.jobsDone, 50) * 0.2 - w.noShows * 8 + (isFavorite ? 10 : 0);
}

export function tierOf(points: number) {
  if (points >= 300) return { id: 'GOLD', ar: 'ذهبي', fr: 'Or', next: null as number | null };
  if (points >= 100) return { id: 'SILVER', ar: 'فضي', fr: 'Argent', next: 300 };
  return { id: 'BRONZE', ar: 'برونز', fr: 'Bronze', next: 100 };
}

/**
 * Auto-pick the best crew: top scores, but keep ~20% of seats for newcomers (< 5 jobs)
 * so new workers can build a history.
 */
export function autoPick<T extends Scorable & { id: string; isFavorite?: boolean }>(candidates: T[], seats: number) {
  const ranked = [...candidates].sort((a, b) => workerScore(b, b.isFavorite) - workerScore(a, a.isFavorite));
  const newcomerSeats = seats >= 5 ? Math.floor(seats * 0.2) : 0;
  const newcomers = ranked.filter((c) => c.jobsDone < 5).slice(0, newcomerSeats);
  const rest = ranked.filter((c) => !newcomers.includes(c)).slice(0, seats - newcomers.length);
  return [...rest, ...newcomers];
}
