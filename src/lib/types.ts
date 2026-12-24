export type LessonKind = 'CM' | 'TD' | 'TP' | 'Examen' | 'Cours';

export type Lesson = {
  uid: string;
  start: number; // ms
  end: number;
  code: string; // premier code, identifiant stable : ex. R107, SAE12
  codes?: string[]; // tous les codes de l'événement, pour les intitulés multi-codes
  subject: string; // ex. Programmation
  fullName: string;
  kind: LessonKind;
  detail: string; // précision du titre (« Tiers temps »…)
  room: string;
  teacher: string;
};

export type Homework = {
  id: string;
  code: string;
  subject: string;
  text: string;
  due: string; // AAAA-MM-JJ
  done: boolean;
  source: 'perso' | 'moodle';
};

export type Grade = {
  id: string;
  code: string;
  subject: string;
  title: string;
  value: number;
  outOf: number;
  coef: number;
  date: string; // AAAA-MM-JJ
  /** Importée de l'intranet de l'IUT : la note et le barème y sont mis à jour. */
  source?: 'intranet';
  teacher?: string;
};

/** Coefficients d'une matière dans chaque UE : [UE1, UE2, UE3]. */
export type UeCoefs = [number, number, number];

export type Theme = 'auto' | 'light' | 'dark';

export type Settings = {
  name: string; // prénom
  lastName: string;
  theme: Theme;
  group: string;
  semester: 1 | 2;
  reminders: boolean;
  /** Affiche le pense-bête sur l'accueil ; son contenu est conservé lorsqu'il est masqué. */
  showMemo: boolean;
};
