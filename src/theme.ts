import { useMemo } from 'react';
import { StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

import { useStore } from './store';

const LIGHT = {
  green: '#17795E', // texte et icônes
  fill: '#17795E', // fonds sous du texte blanc
  greenDark: '#0F5E48',
  greenSoft: '#E3F2EC',
  bg: '#F1F3F4',
  card: '#FFFFFF',
  soft: '#F8FAFA',
  tag: '#E8ECEE',
  tagText: '#475359',
  text: '#20292D',
  muted: '#627076',
  faint: '#A9B3B7',
  line: '#E1E5E7',
  red: '#C62828',
  redFill: '#C62828', // fond sous du texte blanc
  redSoft: '#FDECEA',
};

export type Palette = typeof LIGHT;

const DARK: Palette = {
  green: '#5CC9A7',
  fill: '#13664F',
  greenDark: '#8ADBC0',
  greenSoft: '#17332B',
  bg: '#101416',
  card: '#1B2124',
  soft: '#20282B',
  tag: '#2E383C',
  tagText: '#C3CDD1',
  text: '#E8EDEF',
  muted: '#9AA7AD',
  faint: '#5D696E',
  line: '#2C3539',
  red: '#FF8A80',
  redFill: '#B3362F',
  redSoft: '#3A1F1E',
};

/** Thème choisi dans les réglages ; « auto » suit celui du système. */
export function useDark(): boolean {
  const { theme } = useStore().settings;
  const system = useColorScheme();
  return (theme === 'auto' ? system : theme) === 'dark';
}

/** Palette choisie dans les réglages ; « auto » suit le thème du téléphone. */
export function useTheme(): Palette {
  return useDark() ? DARK : LIGHT;
}

/** Feuille de styles qui suit le thème : `const useStyles = makeStyles((C) => ({ … }))`. */
export function makeStyles<const T extends Record<string, ViewStyle | TextStyle>>(build: (C: Palette) => T) {
  return function useStyles(): T {
    const C = useTheme();
    return useMemo(() => StyleSheet.create(build(C) as Record<string, ViewStyle>) as unknown as T, [C]);
  };
}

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
