import { S1 } from './s1';
import type { Grade, UeCoefs } from './types';

export type SubjectAverage = { code: string; subject: string; average: number | null; grades: Grade[] };

const weighted = (items: { v: number; c: number }[]): number | null => {
  const total = items.reduce((s, i) => s + i.c, 0);
  return total > 0 ? items.reduce((s, i) => s + i.v * i.c, 0) / total : null;
};

export const on20 = (g: Grade) => (g.value / g.outOf) * 20;

export const semesterOf = (code: string): 1 | 2 | null => {
  const m = code.match(/^(?:R|SAE)([12])\d/);
  return m ? (Number(m[1]) as 1 | 2) : null;
};

export function subjectAverages(grades: Grade[]): SubjectAverage[] {
  const map = new Map<string, Grade[]>();
  for (const g of grades) map.set(g.code, [...(map.get(g.code) ?? []), g]);
  return [...map.entries()]
    .map(([code, list]) => ({
      code,
      subject: list[0].subject,
      grades: list,
      average: weighted(list.map((g) => ({ v: on20(g), c: g.coef }))),
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** Moyenne simple des matières notées, indicative (sans coefficient d'UE). */
export function overall(subjects: SubjectAverage[]): number | null {
  return weighted(subjects.flatMap((s) => (s.average === null ? [] : [{ v: s.average, c: 1 }])));
}

const S1_UE = new Map(S1.map((x) => [x.code, x.ue]));

/** Coefficients saisis à la main, sinon ceux du fichier S1. */
export const ueCoefs = (code: string, coefs: Record<string, UeCoefs>): UeCoefs =>
  coefs[code]?.some((c) => c > 0) ? coefs[code] : S1_UE.get(code) ?? [0, 0, 0];

/** Moyenne d'UE sur les seules matières déjà notées. */
export function ueAverage(subjects: SubjectAverage[], coefs: Record<string, UeCoefs>, ue: 0 | 1 | 2) {
  return weighted(
    subjects.flatMap((s) =>
      s.average === null ? [] : [{ v: s.average, c: ueCoefs(s.code, coefs)[ue] }],
    ),
  );
}

/** Moyenne indicative du pôle Ressources ou SAÉ, avec les coefficients du fichier S1. */
export function poleAverage(subjects: SubjectAverage[], sae: boolean) {
  const by = new Map(subjects.map((s) => [s.code, s.average]));
  return weighted(
    S1.filter((x) => x.code.startsWith('SAE') === sae).flatMap((x) => {
      const v = by.get(x.code);
      return v === null || v === undefined ? [] : [{ v, c: x.coef }];
    }),
  );
}

export const fmt = (n: number | null): string => (n === null ? '–' : n.toFixed(2).replace('.', ','));

/** Lit un nombre saisi à la française (« 14,5 »). NaN si invalide. */
export const num = (s: string): number => (s.trim() ? Number(s.trim().replace(',', '.')) : NaN);
