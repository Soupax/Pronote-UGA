export const C = {
  green: '#17795E',
  greenDark: '#0F5E48',
  greenSoft: '#E3F2EC',
  bg: '#F1F3F4',
  card: '#FFFFFF',
  text: '#20292D',
  muted: '#6B777D',
  line: '#E1E5E7',
  red: '#C62828',
  orange: '#C96A00',
};

const PALETTE = [
  '#E5737A', '#4C9BD6', '#8E6CC0', '#E39A3B', '#3FA796', '#C65D9B',
  '#6C8F3C', '#5B73C9', '#B8804F', '#2F9FB0', '#D9654A', '#7A7F3A',
];

/** Couleur stable par matière (« Maths » garde la sienne d'un semestre à l'autre). */
export function subjectColor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
