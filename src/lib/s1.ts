import type { UeCoefs } from './types';

// Source : BUT-UE-Compétences.xlsx, feuille S1 (notes du fichier volontairement ignorées).
// Les coefficients ont été revérifiés dans les trois UE ; SAE1.06 n'a pas de coefficient dans le fichier.
type CatalogItem = { code: string; label: string; name: string; coef: number; ue: UeCoefs };

const item = (label: string, name: string, coef: number, ue: UeCoefs): CatalogItem => ({
  // « R1.16.AL » → R116, « SAE1.02 » → SAE12 (codes de l'emploi du temps)
  code: label.startsWith('SAE') ? `SAE1${label.slice(-1)}` : `R1${label.slice(3, 5)}`,
  label,
  name,
  coef,
  ue,
});

export const UE_NAMES = ['Administrer', 'Connecter', 'Programmer'] as const;

export const S1: CatalogItem[] = [
  item('R1.01', 'Initiation aux réseaux informatiques', 21, [13, 4, 4]),
  item('R1.02', 'Principes et architecture des réseaux', 12, [12, 0, 0]),
  item('R1.03', 'Réseaux locaux et équipements actifs', 11, [7, 2, 2]),
  item('R1.04', 'Fondamentaux des systèmes électroniques', 16, [8, 8, 0]),
  item('R1.05', 'Supports de transmission pour les réseaux locaux', 6, [0, 6, 0]),
  item('R1.06', 'Architecture des systèmes numériques et informatiques', 10, [5, 0, 5]),
  item('R1.07', 'Fondamentaux de la programmation', 19, [0, 0, 19]),
  item('R1.08', "Bases des systèmes d'exploitation", 12, [6, 0, 6]),
  item('R1.09', 'Introduction aux technologies Web', 4, [0, 0, 4]),
  item('R1.10', 'Anglais de communication et initiation au vocabulaire technique', 15, [5, 5, 5]),
  item('R1.11', 'Expression-Culture-Communication Professionnelles 1', 14, [4, 5, 5]),
  item('R1.12', "PPP: Connaître son champ d'activité", 6, [2, 2, 2]),
  item('R1.13', 'Mathématiques du signal', 10, [4, 6, 0]),
  item('R1.14', 'Mathématiques des transmissions', 10, [4, 6, 0]),
  item('R1.15', 'Gestion de projet', 6, [0, 3, 3]),
  item('R1.16.AL', 'Statistiques', 8, [2, 6, 0]),
  item('SAE1.01', 'RT1 "Sensibilisation à l\'hygiène informatique et à la cybersécurité"', 10, [10, 0, 0]),
  item('SAE1.02', 'RT1 "S’initier aux réseaux informatiques"', 31, [31, 0, 0]),
  item('SAE1.03', 'RT2 "Découvrir un dispositif de transmission"', 36, [0, 36, 0]),
  item('SAE1.04', 'RT3 "Se présenter sur Internet"', 8, [0, 0, 8]),
  item('SAE1.05', 'RT3 "Traiter des données"', 35, [0, 0, 35]),
  item('SAE1.06', 'Portfolio', 0, [0, 0, 0]),
];

/** Nom officiel réservé aux Notes ; les autres semestres sont préservés. */
export function catalogSubject(code: string, current: string): string {
  return S1.find((x) => x.code === code)?.name ?? current;
}
