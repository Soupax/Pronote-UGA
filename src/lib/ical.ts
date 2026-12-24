import ICAL from 'ical.js';

import type { Homework, Lesson, LessonKind } from './types';

type RawEvent = {
  uid: string;
  start: Date;
  end: Date;
  summary: string;
  location: string;
  description: string;
};

function readEvents(text: string): RawEvent[] {
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error("Ce lien ne renvoie pas d'agenda iCal.");
  const root = new ICAL.Component(ICAL.parse(text) as any);
  return root.getAllSubcomponents('vevent').flatMap((v) => {
    const ev = new ICAL.Event(v);
    if (!ev.startDate) return [];
    return [
      {
        uid: ev.uid,
        start: ev.startDate.toJSDate(),
        end: ev.endDate.toJSDate(),
        summary: ev.summary ?? '',
        location: ev.location ?? '',
        description: ev.description ?? '',
      },
    ];
  });
}

const isGroup = (l: string) => /^RT\d/i.test(l);
const isTitle = (l: string) => /^(R\d\.|RC?\d|SA[EÉ])/i.test(l);
// Les enseignants sont écrits entièrement en majuscules dans ADE.
const isTeacher = (l: string) => /^[A-ZÀ-Þ][A-ZÀ-Þ' -]+$/.test(l) && l.includes(' ');

// ADE abrège deux matières ; leur description donne le code officiel.
const ALIAS: Record<string, string> = { RC01: 'R116', RC03: 'R215' };
export const canonCode = (code: string) => ALIAS[code] ?? code;

const normCode = (code: string) => canonCode(code.replace(/\s/g, '').toUpperCase().replace(/É/g, 'E'));
const FIRST_CODE = /^(RC?\s?\d{2,3}|SA[EÉ]\s?\d{2})/i;
const NEXT_CODE = /^\s*(?:et|&|,|;|\/|\+|-)?\s*(RC?\s?\d{2,3}|SA[EÉ]\s?\d{2})/i;
// Un numéro nu hérite du préfixe SAE (« SAE14 et 15 »), jamais après un tiret :
// « R107 - 12 groupes » doit rester un intitulé, pas une liste de codes.
const NEXT_SAE_NUMBER = /^\s*(?:et|&|,|;|\/|\+)\s*(\d{2})(?!\d)/i;

function summaryCodes(summary: string) {
  const codes: string[] = [];
  let rest = summary.trim();
  const first = rest.match(FIRST_CODE);
  if (first) {
    codes.push(normCode(first[1]));
    rest = rest.slice(first[0].length);
    for (;;) {
      const next = rest.match(NEXT_CODE);
      if (next) {
        codes.push(normCode(next[1]));
        rest = rest.slice(next[0].length);
        continue;
      }
      const bare = codes[codes.length - 1].startsWith('SAE') ? rest.match(NEXT_SAE_NUMBER) : null;
      if (bare) {
        codes.push(`SAE${bare[1]}`);
        rest = rest.slice(bare[0].length);
        continue;
      }
      break;
    }
    rest = rest.replace(/^\s*-\s*/, '');
  }
  return { codes, rest };
}

export function parseSummary(summary: string) {
  const { codes, rest: initialRest } = summaryCodes(summary);
  let rest = initialRest;
  const code = codes[0] ?? '';

  let kind: LessonKind = 'Cours';
  const details: string[] = [];
  if (/examen|soutenance|tiers[ -]?temps|rattrapages?/i.test(rest)) {
    kind = 'Examen';
    for (const r of [/\(?tiers[ -]?temps\)?/i, /soutenances?/i, /examen/i, /rattrapages?/i]) {
      const hit = rest.match(r);
      if (hit) {
        const word = hit[0].replace(/[()]/g, '').toLowerCase();
        if (word !== 'examen') details.push(word[0].toUpperCase() + word.slice(1));
        rest = rest.replace(r, '');
      }
    }
  } else {
    const k = rest.match(/(?:^|[\s-])(CM|TD|TP)\d*\s*$/);
    if (k) {
      kind = k[1] as LessonKind;
      rest = rest.slice(0, k.index);
    }
  }
  // La suppression d'un mot-clé peut laisser deux séparateurs successifs (« - - »).
  rest = rest.replace(/(?:\s*-\s*){2,}/g, ' - ');
  rest = rest.replace(/[\s-]+$/, '').replace(/^[\s-]+/, '').replace(/\s+/g, ' ');
  if (code) {
    // « Maths - QCM Logs » : la matière puis une précision.
    const parts = rest.split(/\s+-\s+/);
    if (parts.length > 1) details.unshift(...parts.splice(1));
    rest = parts[0];
  }
  const label = codes.length && codes.every((c) => c.startsWith('SAE'))
    ? `SAÉ ${codes.map((c) => c.slice(3)).join(' et ')}`
    : codes.map((c) => (c.startsWith('SAE') ? `SAÉ ${c.slice(3)}` : c)).join(' et ');
  // Le nom et les précisions restent ceux d'ADE ; les badges sont simplement séparés du titre.
  if (codes.length > 1 && rest) details.unshift(label);
  const subject = rest || label || 'Cours';
  return { code, codes, subject, kind, detail: details.join(' · ') };
}

export function cleanRoom(location: string): string {
  return location
    .split(',')
    .map((s) => s.replace(/\(\d+ pl\)/, '').trim())
    .filter((s) => s && !/^[!*\s]+$/.test(s))
    .sort()
    .join(', ');
}

/** Accepte « 73758 » ou un lien contenant l'identifiant. Renvoie '' si invalide. */
export function adeId(input: string): string {
  const s = input.trim();
  if (/^\d+$/.test(s)) return s;
  return s.match(/^https:\/\/intranet\.iut-valence\.fr\/(?:edt|ICS_ADE)\/(\d+)(?:\.ics)?\/?$/i)?.[1] ?? '';
}

export const adeUrl = (id: string) => `https://intranet.iut-valence.fr/ICS_ADE/${id}.ics`;

/** Groupe le plus précis cité dans l'agenda, ex. « RT1 · TD2 · TP4 ». */
export function groupOf(text: string): string {
  const count = new Map<string, number>();
  for (const e of readEvents(text))
    for (const l of e.description.split('\n').map((x) => x.trim()))
      if (isGroup(l)) count.set(l, (count.get(l) ?? 0) + 1);
  const best = [...count].sort(
    (a, b) => b[0].split('-').length - a[0].split('-').length || b[1] - a[1])[0];
  return best ? best[0].replace(/-/g, ' · ') : '';
}

export function parseAde(text: string): Lesson[] {
  return readEvents(text)
    .map((e) => {
      const lines = e.description
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('(Export'));
      const teacher = lines.filter((l) => !isGroup(l) && !isTitle(l) && isTeacher(l)).join(', ');
      const s = parseSummary(e.summary);
      const full = lines.find((l) => isTitle(l) && !isGroup(l));
      return {
        uid: e.uid,
        start: e.start.getTime(),
        end: e.end.getTime(),
        ...s,
        fullName: full ?? e.summary,
        room: cleanRoom(e.location),
        teacher,
      };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/**
 * Le flux ADE ne contient que les cours à venir : on garde les cours déjà
 * passés, et le flux remplace tout le reste (annulations comprises).
 */
export function mergeLessons(old: Lesson[], fresh: Lesson[], todayStart: number): Lesson[] {
  const ids = new Set(fresh.map((l) => l.uid));
  return [...old.filter((l) => l.end < todayStart && !ids.has(l.uid)), ...fresh].sort(
    (a, b) => a.start - b.start || a.end - b.end,
  );
}

/** Conserve l'état « fait » et les échéances passées ; retire les échéances à venir supprimées. */
export function mergeMoodle(old: Homework[], fresh: Homework[], today: string): Homework[] {
  const done = new Map(old.map((h) => [h.id, h.done]));
  const ids = new Set(fresh.map((h) => h.id));
  return [
    ...old.filter((h) => h.source === 'perso' || (h.due < today && !ids.has(h.id))),
    ...fresh.map((h) => ({ ...h, done: h.done || (done.get(h.id) ?? false) })),
  ];
}
