import { dayKey, fromKey } from './dates';

export type EdtSearchParams = { date?: unknown; from?: unknown };
export type HomeEdtRequest = { fromHome: boolean; day: string | null };

/** Paramètres ponctuels passés par « Tout voir » sur l'accueil. */
export function homeEdtParams(day: string) {
  return { date: day, from: 'accueil' } as const;
}

/** Lit la demande de l'accueil ; un jour invalide est ignoré mais la demande reste à consommer. */
export function readHomeEdtRequest(params: EdtSearchParams): HomeEdtRequest {
  if (params.from !== 'accueil') return { fromHome: false, day: null };
  const day = typeof params.date === 'string' && isDayKey(params.date) ? params.date : null;
  return { fromHome: true, day };
}

function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return dayKey(fromKey(value)) === value;
}
