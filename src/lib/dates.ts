export const dayKey = (d: Date | number): string => {
  const x = new Date(d);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
};

export const fromKey = (k: string): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (k: string, n: number): string => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

/** Jour marqué le plus proche dans la direction demandée, `from` exclu ; null s'il n'y en a aucun. */
export const nextMarkedDay = (from: string, delta: -1 | 1, marked: ReadonlySet<string>): string | null => {
  let best: string | null = null;
  for (const day of marked) {
    if (delta === 1 ? day <= from : day >= from) continue;
    if (best === null || (delta === 1 ? day < best : day > best)) best = day;
  }
  return best;
};

/** Lundi de la semaine contenant ce jour. */
export const mondayOf = (k: string): string => addDays(k, -((fromKey(k).getDay() + 6) % 7));

export const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DAYS_SHORT = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
export const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
export const MONTHS_SHORT = [
  'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
  'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
];

export const longDay = (k: string): string => {
  const d = fromKey(k);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const shortDay = (k: string): string => {
  const d = fromKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/** « lun. 04 janv. » — format du sélecteur de jour Pronote. */
export const pronoteDay = (k: string): string => {
  const d = fromKey(k);
  return `${DAYS_SHORT[d.getDay()]} ${String(d.getDate()).padStart(2, '0')} ${MONTHS_SHORT[d.getMonth()]}`;
};

/** « lundi 4 janv. » — format du ruban « Pour … » sur l'accueil Pronote. */
export const pronoteDue = (k: string): string => {
  const d = fromKey(k);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};

/** « 10 déc. » — format court des dernières notes Pronote. */
export const pronoteShortDate = (k: string): string => {
  const d = fromKey(k);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
};

/** Parties empilées pour la vignette date carrée dans Mes notes. */
export const pronoteDateParts = (k: string): { day: string; month: string } => {
  const d = fromKey(k);
  return { day: String(d.getDate()), month: MONTHS_SHORT[d.getMonth()] };
};

/** « du 4 au 8 janv. » ou « du 30 nov. au 4 déc. ». */
export const pronoteWeekRange = (first: string, last: string): string => {
  const a = fromKey(first), b = fromKey(last);
  const start = a.getMonth() === b.getMonth()
    ? `${a.getDate()}`
    : `${a.getDate()} ${MONTHS_SHORT[a.getMonth()]}`;
  return `du ${start} au ${b.getDate()} ${MONTHS_SHORT[b.getMonth()]}`;
};

/** Numéro de semaine ISO (1–53). */
export const isoWeek = (k: string): number => {
  const d = fromKey(k);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
};

export const time = (ms: number): string => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`;
};

/** « 8h00 », « 14h30 » — sans zéro initial avant les heures < 10 comme dans Pronote. */
export const pronoteTime = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
};
