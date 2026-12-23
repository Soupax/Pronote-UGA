// Notes publiées sur l'intranet de l'IUT, après connexion par le CAS de l'UGA.
// Lecture de la page HTML : aucune dépendance, pour tourner aussi en arrière-plan.
import type { Grade } from './types';

export const INTRANET_HOST = 'intranet.iut-valence.fr';
export const CAS_HOST = 'authentification.univ-grenoble-alpes.fr';
export const HOME_URL = `https://${INTRANET_HOST}/`;
export const NOTES_URL = `https://${INTRANET_HOST}/notes/`;
export const CAS_LOGOUT = `https://${CAS_HOST}/cas/logout`;

/** Configuration transmise à l'écran intranet pour terminer la connexion de l'app. */
export type IntranetSetup = { thenMoodle: boolean; name: string; lastName: string };

/** Nom d'hôte en minuscules d'une URL HTTPS sans port ni identifiants, ou '' si invalide. */
export function hostOf(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.port || u.username || u.password) return '';
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** La page de connexion de l'université s'affiche à la place des notes : pas (encore) connecté. */
export class IntranetSessionError extends Error {
  constructor() {
    super('connexion à l’intranet non aboutie, réessaie');
  }
}

/** Vérifie la page finale après redirections, sans jamais journaliser son URL. */
export function validateIntranetPageUrl(url: string): void {
  const host = hostOf(url);
  if (host === CAS_HOST) throw new IntranetSessionError();
  if (host !== INTRANET_HOST) throw new Error('adresse de l’intranet non autorisée');
}

export type Column = { label: string; value: number | null; outOf: number | null };
export type Evaluation = { title: string; date: string; teacher: string; columns: Column[] };
/** Note prête à importer ; `code` vide si la matière n'est pas reconnue. */
export type Imported = {
  id: string;
  code: string;
  title: string;
  value: number;
  outOf: number;
  coef: number;
  date: string;
  teacher: string;
};

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', icirc: 'î', iuml: 'ï',
  ocirc: 'ô', ucirc: 'û', ugrave: 'ù', Eacute: 'É', Egrave: 'È', Agrave: 'À', Ccedil: 'Ç',
};

const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== '#') return NAMED[e] ?? m;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });

const text = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const cells = (html: string, tag: 'th' | 'td') =>
  [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => text(m[1]));
const num = (s: string) => Number(s.replace(',', '.'));

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 25 novembre 2026 à 11:44 par Denis Dupont » → date AAAA-MM-JJ et enseignant. */
function published(info: string): { date: string; teacher: string } {
  const d = info.toLowerCase().replace('fevrier', 'février').replace('aout', 'août').replace('decembre', 'décembre')
    .match(/(\d{1,2})\s+([a-zéû]+)\s+(\d{4})/);
  const month = d ? MONTHS.indexOf(d[2]) : -1;
  return {
    date: d && month >= 0 ? `${d[3]}-${String(month + 1).padStart(2, '0')}-${d[1].padStart(2, '0')}` : '',
    teacher: info.match(/\bpar\s+(.+?)\s*\)?\s*$/i)?.[1] ?? '',
  };
}

/** « 12,5 » → 12.5 ; « 12,5/20 » donne aussi le barème ; « ABS » ou vide → null. */
function cellValue(s: string): { value: number | null; outOf: number | null } {
  const m = s.replace(/\s/g, '').match(/^(\d+(?:[.,]\d+)?)(?:\/(\d+(?:[.,]\d+)?))?$/);
  return m ? { value: num(m[1]), outOf: m[2] ? num(m[2]) : null } : { value: null, outOf: null };
}

// Intitulé puis « (date par enseignant) ». La page ferme la balise avec des attributs : « </span class="h3"> ».
const HEAD = /<span\b[^>]*class="[^"]*\bh4\b[^"]*"[^>]*>([^<]*)<\/span\b[^>]*>([^<]*)/gi;

/** Page de connexion du CAS reçue au lieu des notes. */
export const isLoginPage = (html: string) => /name="execution"/.test(html) && /name="password"/.test(html);

/** Évaluations de la page des notes, dans l'ordre de la page (les plus récentes d'abord). */
export function parseNotes(html: string): Evaluation[] {
  if (isLoginPage(html)) throw new IntranetSessionError();
  const heads = [...html.matchAll(HEAD)];
  const list = heads.map((h, i) => {
    const block = html.slice(h.index + h[0].length, heads[i + 1]?.index ?? html.length);
    const table = block.match(/<table\b[\s\S]*?<\/table>/i)?.[0] ?? '';
    const labels = cells(table, 'th');
    const body = table.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] ?? table;
    // Première ligne de notes ; la page met parfois les cellules directement dans <tbody>, sans <tr>.
    const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tbody>|$)/gi)].map((r) => r[1]);
    const row = rows.find((r) => /<td\b/i.test(r)) ?? body;
    const columns = cells(row, 'td').map((v, j) => ({ label: labels[j] ?? '', ...cellValue(v) }));
    return { title: text(h[1]), ...published(text(h[2])), columns };
  });
  // Des tableaux mais aucune évaluation lisible : la page a changé, mieux vaut le dire que ne rien montrer.
  const tables = (html.match(/<table\b/gi) ?? []).length;
  if (tables && list.filter((e) => e.columns.length).length < tables) throw new Error('page des notes non reconnue');
  return list;
}

/** Code de matière de l'emploi du temps : « R1.04 » → R104, « R113 » → R113, « SAÉ 1.02 » → SAE12. */
export function codeOf(s: string): string {
  const sae = s.match(/\bSA[EÉ]\s?([1-6])\s?\.?\s?0?(\d)(?!\d)/i);
  if (sae) return `SAE${sae[1]}${sae[2]}`;
  const r = s.match(/\bR\s?([1-6])\s?\.?\s?(\d{2})(?!\d)/i);
  return r ? `R${r[1]}${r[2]}` : '';
}

/** Retire le code de matière de l'intitulé, déjà affiché avec la matière. */
function withoutCode(s: string): string {
  const rest = s.replace(/\bSA[EÉ]\s?[1-6]\s?\.?\s?0?\d(?!\d)|\bR\s?[1-6]\s?\.?\s?\d{2}(?!\d)/i, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s:–—-]+|[\s:–—-]+$/g, '');
  return rest || s;
}

/** Une seule colonne : son en-tête ou l'intitulé, le plus détaillé des deux (« TP » < « TP noté »). */
const richer = (title: string, label: string) => (withoutCode(label).length > withoutCode(title).length ? label : title);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FINAL = /note\s*finale|moyenne|^final/i;
const outOfLabel = (label: string) => label.match(/\/\s*(\d+(?:[.,]\d+)?)\s*$/)?.[1];
const coefLabel = (label: string) => label.match(/\((\d+(?:[.,]\d+)?)\)/)?.[1];

/**
 * Une note par évaluation : sa « Note finale » s'il y en a une, sinon une par colonne,
 * avec le barème (« /10 ») et le coefficient (« (2) ») lus dans l'en-tête.
 */
export function toImported(list: Evaluation[], today: string): Imported[] {
  const out: Imported[] = [];
  const ids = new Set<string>();
  for (const e of list) {
    const final = e.columns.find((c) => FINAL.test(c.label) && c.value !== null);
    const cols = final ? [final] : e.columns.filter((c) => c.value !== null);
    for (const c of cols) {
      const single = final !== undefined || cols.length === 1;
      const code = codeOf(e.title) || codeOf(c.label);
      const name = final || !c.label ? e.title : single ? richer(e.title, c.label) : `${e.title} · ${c.label}`;
      const value = c.value as number;
      let outOf = c.outOf ?? num(outOfLabel(c.label) ?? '20');
      if (!(outOf > 0) || value > outOf) outOf = value <= 20 ? 20 : value;
      const coef = single ? 1 : num(coefLabel(c.label) ?? '1') || 1;
      // Identifiant stable d'une actualisation à l'autre, même si la note change.
      const base = `intranet:${slug(e.title)}:${slug(e.teacher)}:${slug(final ? 'final' : c.label)}`;
      let id = base;
      for (let n = 2; ids.has(id); n++) id = `${base}:${n}`;
      ids.add(id);
      out.push({ id, code, title: code ? withoutCode(name) : name, value, outOf, coef, date: e.date || today, teacher: e.teacher });
    }
  }
  return out;
}

/** Matière d'une note importée dont le code n'a pas été reconnu. */
export const UNSORTED = 'Matière à classer';

/**
 * Ajoute les nouvelles notes de l'intranet et met à jour la valeur des autres. La matière,
 * l'intitulé et le coefficient choisis dans l'app sont gardés. Rien n'est retiré : l'intranet
 * peut ne montrer que le semestre en cours. `hidden` : notes supprimées dans l'app.
 */
export function mergeImported(grades: Grade[], fresh: Imported[], hidden: readonly string[], subjectOf: (code: string) => string): Grade[] {
  const byId = new Map(fresh.map((f) => [f.id, f]));
  const known = new Set(grades.map((g) => g.id));
  const skip = new Set(hidden);
  const updated = grades.map((g) => {
    const f = g.source === 'intranet' ? byId.get(g.id) : undefined;
    return f && (f.value !== g.value || f.outOf !== g.outOf || f.date !== g.date || f.teacher !== g.teacher)
      ? { ...g, value: f.value, outOf: f.outOf, date: f.date, teacher: f.teacher }
      : g;
  });
  const added: Grade[] = fresh
    .filter((f) => !known.has(f.id) && !skip.has(f.id))
    .map((f) => ({
      id: f.id, code: f.code, subject: f.code ? subjectOf(f.code) : UNSORTED, title: f.title,
      value: f.value, outOf: f.outOf, coef: f.coef, date: f.date, source: 'intranet', teacher: f.teacher,
    }));
  return added.length || updated.some((g, i) => g !== grades[i]) ? [...updated, ...added] : grades;
}
